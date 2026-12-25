<?php

namespace Laravel\Telescope\Tests\Http;

use Illuminate\Foundation\Auth\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Laravel\Telescope\Http\Middleware\Authorize;
use Laravel\Telescope\Tests\FeatureTestCase;
use Orchestra\Testbench\Http\Middleware\VerifyCsrfToken;

class AiControllerTest extends FeatureTestCase
{
    /** {@inheritdoc} */
    #[\Override]
    protected function setUp(): void
    {
        parent::setUp();

        UserWithTokens::$created = [];
    }

    public function test_config_returns_no_credentials()
    {
        $this->withoutMiddleware([Authorize::class]);

        $this->actingAs(new UserWithTokens)
            ->get('/telescope/telescope-api/ai/config', ['Cookie' => 'laravel_session=fake-session; XSRF-TOKEN=fake-xsrf'])
            ->assertSuccessful()
            ->assertExactJson(['configured' => false, 'provider' => 'openai', 'model' => config('telescope.ai.model')])
            ->assertDontSee('fake-');

        $this->assertSame([], UserWithTokens::$created);
    }

    public function test_curl_token_is_created_once_per_session()
    {
        $this->withoutTelescopeGuards();
        $this->freezeTime();
        $this->actingAs(new UserWithTokens);

        $response = $this->post('/telescope/telescope-api/ai/curl-token')
            ->assertSuccessful()
            ->assertExactJson(['bearer_token' => 'fake-token-1']);

        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));

        $this->post('/telescope/telescope-api/ai/curl-token')->assertExactJson(['bearer_token' => 'fake-token-1']);

        $this->assertCount(1, UserWithTokens::$created);
        $this->assertTrue(UserWithTokens::$created[0]->equalTo(now()->addHour()));

        $this->travel(61)->minutes();

        $this->post('/telescope/telescope-api/ai/curl-token')->assertExactJson(['bearer_token' => 'fake-token-2']);
    }

    public function test_curl_token_needs_a_user_that_can_create_tokens()
    {
        $this->withoutTelescopeGuards();

        $this->post('/telescope/telescope-api/ai/curl-token')->assertStatus(422)->assertJsonStructure(['error']);

        $this->actingAs(new User)
            ->post('/telescope/telescope-api/ai/curl-token')
            ->assertStatus(422)
            ->assertJsonStructure(['error']);
    }

    public function test_curl_token_needs_telescope_access()
    {
        $this->withoutMiddleware([VerifyCsrfToken::class, ValidateCsrfToken::class, PreventRequestForgery::class]);

        $this->actingAs(new UserWithTokens)
            ->post('/telescope/telescope-api/ai/curl-token')
            ->assertStatus(403);

        $this->assertSame([], UserWithTokens::$created);
    }

    private function withoutTelescopeGuards(): void
    {
        $this->withoutMiddleware([Authorize::class, VerifyCsrfToken::class, ValidateCsrfToken::class, PreventRequestForgery::class]);
    }
}

class UserWithTokens extends User
{
    /** @var \Illuminate\Support\Carbon[] */
    public static array $created = [];

    public function createToken($name, array $abilities, $expiresAt)
    {
        self::$created[] = $expiresAt;

        return (object) ['plainTextToken' => 'fake-token-'.count(self::$created)];
    }
}
