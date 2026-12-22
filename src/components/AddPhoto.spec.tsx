// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AddPhoto from './AddPhoto.tsx';

const addPhoto = vi.hoisted(() => vi.fn());
vi.mock('astro:actions', () => ({ actions: { addPhoto } }));
const resizePhoto = vi.hoisted(() => vi.fn());
vi.mock('./resize-photo.ts', () => ({ resizePhoto }));

let container: HTMLElement;

beforeEach(() => {
  addPhoto.mockReset();
  resizePhoto.mockReset().mockResolvedValue({ blob: new Blob(['x']), base64: '/9j/AAAA' });
  container = document.createElement('div');
  document.body.append(container);
  act(() => render(<AddPhoto recipeId="recX1" />, container));
});

afterEach(() => {
  render(null, container);
  container.remove();
});

const input = () => container.querySelector<HTMLInputElement>('input[type="file"]');

async function pickPhoto() {
  await act(async () => {
    Object.defineProperty(input()!, 'files', {
      value: [new File(['x'], 'photo.jpg')],
      configurable: true,
    });
    input()!.dispatchEvent(new Event('change', { bubbles: true }));
    // Let the resize and the upload settle (several promise steps)
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('AddPhoto', () => {
  it('leaves the choice between camera and photo library to the phone', () => {
    expect(container.textContent).toBe('Foto hinzufügen');
    expect(input()!.hasAttribute('capture')).toBe(false);
  });

  it('shows the photo in place of the button while it uploads', async () => {
    addPhoto.mockReturnValue(new Promise(() => {}));
    await pickPhoto();
    expect(input()).toBeNull();
    expect(container.querySelector('img')).not.toBeNull();
    expect(container.textContent).toBe('Foto wird gespeichert …');
  });

  it('uploads the shrunk photo for this recipe and says thanks', async () => {
    addPhoto.mockResolvedValue({ error: undefined });
    await pickPhoto();
    expect(addPhoto).toHaveBeenCalledWith({ id: 'recX1', file: '/9j/AAAA' });
    expect(container.querySelector('img')).not.toBeNull();
    expect(input()).toBeNull();
    expect(container.textContent).toBe('Danke, das Foto ist gespeichert!');
  });

  it('offers another try when saving fails', async () => {
    addPhoto.mockResolvedValue({ error: new Error('boom') });
    await pickPhoto();
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('Das Foto konnte nicht gespeichert werden.');
    expect(container.textContent).toContain('Nochmal versuchen');

    addPhoto.mockResolvedValue({ error: undefined });
    await pickPhoto();
    expect(container.querySelector('img')).not.toBeNull();
  });
});
