import { flushPromises, mount } from '@vue/test-utils';
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Base from '../base';
import CacheIndex from '../screens/cache/index.vue';
import IndexScreen from './IndexScreen.vue';

const created_at = '2026-10-13T12:00:00.000000Z';

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-10-13T12:10:00Z') });
    vi.stubGlobal('Telescope', { basePath: '/telescope' });
    vi.spyOn(axios, 'post').mockResolvedValue({
        data: {
            status: 'enabled',
            entries: [{ id: 'entry-id', sequence: 1, created_at, content: { key: 'users.1', type: 'hit' } }],
        },
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('index screen', () => {
    it('keeps the full date when it refreshes the relative time', async () => {
        const wrapper = mount(CacheIndex, {
            attachTo: document.body,
            global: {
                mixins: [Base],
                components: { 'index-screen': IndexScreen },
                mocks: { $route: { query: {} } },
                stubs: { 'router-link': true },
            },
        });
        await flushPromises();

        const cell = wrapper.find('[data-timeago]');
        const date = Base.methods.localTime(created_at);

        expect(cell.text()).toContain('10m ago');
        expect(cell.text()).toContain(date);

        await vi.advanceTimersByTimeAsync(60000);

        expect(cell.text()).toContain('11m ago');
        expect(cell.text()).toContain(date);

        wrapper.unmount();
    });
});
