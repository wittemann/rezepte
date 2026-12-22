// The dashed button that picks a photo, in the last cooking step and in the recipe header card.
import styles from './PhotoPicker.module.css';

type Props = {
  label: string;
  /** Opens the camera right away; without it, iOS asks: photo library, camera or file */
  camera?: boolean;
  /** On the pastel header card: see-through white, and with a camera icon */
  onPastel?: boolean;
  onPick: (file: File) => void;
};

export default function PhotoPicker({ label, camera = false, onPastel = false, onPick }: Props) {
  function handleChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    // Cleared so picking the same photo again after an error still counts as a change
    input.value = '';
    if (file) onPick(file);
  }

  return (
    <label class={`${styles.pick} ${onPastel ? styles.onPastel : ''}`}>
      {onPastel && (
        <svg class={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 8.5h3.2l1.6-2.5h6.4l1.6 2.5H20a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5zM12 10.2a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8" />
        </svg>
      )}
      {label}
      <input
        type="file"
        accept="image/*"
        capture={camera ? 'environment' : undefined}
        class={styles.input}
        onChange={handleChange}
      />
    </label>
  );
}
