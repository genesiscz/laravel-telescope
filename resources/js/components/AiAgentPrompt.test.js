import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Base from '../base';
import AiAgentPrompt from './AiAgentPrompt.vue';
import CopyClipboard from './CopyClipboard.vue';

const entry = { id: 'entry-id', tags: ['Auth:1', 'slow'], content: { uri: '/' } };

let config;
let stream;

/**
 * An event stream whose chunks the test sends one by one.
 */
function eventStream() {
    let controller;

    const body = new ReadableStream({ start: (c) => (controller = c) });

    return {
        body,
        send: (data) => controller.enqueue(new TextEncoder().encode(`data: ${data}\n\n`)),
        close: () => controller.close(),
    };
}

function mountPrompt() {
    return mount(AiAgentPrompt, {
        props: { entry, resource: 'requests' },
        global: { mixins: [Base], components: { 'copy-clipboard': CopyClipboard } },
    });
}

async function ask(wrapper, question) {
    await wrapper.find('textarea').setValue(question);
    await wrapper.find('button').trigger('click');
    await flushPromises();
}

beforeEach(() => {
    config = { configured: true, provider: 'openai', model: 'gpt-4o' };
    stream = eventStream();

    vi.stubGlobal('Telescope', { basePath: '/telescope' });
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url) => {
            if (url.endsWith('/ai/config')) return { ok: true, json: async () => config };
            if (url.endsWith('/ai/ask')) return { ok: true, body: stream.body };

            return { ok: true, json: async () => ({ entry, batch: [] }) };
        })
    );
});

afterEach(() => vi.unstubAllGlobals());

describe('ai agent prompt', () => {
    it('renders the streamed answer when the stream ends', async () => {
        const wrapper = mountPrompt();
        await flushPromises();

        await ask(wrapper, 'Why is this slow?');

        expect(wrapper.text()).toContain('Why is this slow?');
        expect(wrapper.find('button').text()).toBe('Thinking...');

        stream.send(JSON.stringify({ content: 'Add an ' }));
        stream.send(JSON.stringify({ content: 'index.' }));
        stream.send('[DONE]');
        stream.close();
        await vi.waitFor(() => expect(wrapper.text()).toContain('Add an index.'));

        expect(wrapper.find('button').text()).toBe('Ask AI');
        expect(wrapper.text()).not.toContain('Thinking...');
    });

    it('keeps the answers of earlier questions', async () => {
        const wrapper = mountPrompt();
        await flushPromises();

        await ask(wrapper, 'First?');
        stream.send(JSON.stringify({ content: 'One.' }));
        stream.close();
        await vi.waitFor(() => expect(wrapper.text()).toContain('One.'));

        stream = eventStream();
        await ask(wrapper, 'Second?');
        stream.send(JSON.stringify({ error: 'Rate limited' }));
        stream.close();
        await vi.waitFor(() => expect(wrapper.text()).toContain('Error: Rate limited'));

        expect(wrapper.text()).toContain('One.');
    });

    it('shows a curl command per tag', async () => {
        config.bearer_token = 'fake-token';

        const wrapper = mountPrompt();
        await flushPromises();

        expect(wrapper.findAll('.nav-link').map((tab) => tab.text())).toEqual([
            'CURL Command',
            'Query entries for tag Auth:1',
            'Query entries for tag slow',
            'Full Data',
            'Ask AI',
        ]);

        const commands = wrapper.findAll('pre').map((pre) => pre.text());

        expect(commands[0]).toContain("/telescope/telescope-api/requests/entry-id'");
        expect(commands[0]).toContain('Authorization: Bearer fake-token');
        expect(commands[1]).toContain('/telescope-api/requests?tag=Auth%3A1&');
    });

    it('uses the configured model and follows a provider change', async () => {
        const wrapper = mountPrompt();
        await flushPromises();

        const [provider, model] = wrapper.findAll('select');

        expect(provider.element.value).toBe('openai');
        expect(model.element.value).toBe('gpt-4o');

        await provider.setValue('mistral');

        expect(model.element.value).toBe('mistral-large-latest');
    });
});
