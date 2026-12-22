// „Foto hinzufügen“ in the recipe header card (design/README.md, "11. Foto hinzufügen"), only for
// recipes without a photo. It sits where the photo goes and is replaced by the picked one, so the
// page doesn't have to reload.
import { useState } from 'preact/hooks';
import PhotoPicker from './PhotoPicker.tsx';
import Toast from './Toast.tsx';
import styles from './AddPhoto.module.css';
import { TEXT } from './AddPhoto.texts.ts';
import { usePhotoUpload } from './use-photo-upload.ts';

type Props = {
  recipeId: string;
};

export default function AddPhoto({ recipeId }: Props) {
  const { status, previewUrl, upload } = usePhotoUpload(recipeId);
  const [toastSeen, setToastSeen] = useState(false);
  const picked = status === 'uploading' || status === 'saved';

  return (
    <div class={styles.slot}>
      {picked && (
        // The marker tells CookingLauncher not to ask for a photo again
        <div class={styles.photo} data-photo-added>
          {previewUrl && <img class={styles.image} src={previewUrl} alt="" />}
        </div>
      )}
      <div role="status">
        {status === 'uploading' && <span class={styles.uploading}>{TEXT.uploading}</span>}
        {status === 'failed' && <p class={styles.failed}>{TEXT.failed}</p>}
      </div>
      {!picked && (
        <PhotoPicker label={status === 'failed' ? TEXT.retry : TEXT.add} onPastel onPick={upload} />
      )}
      <Toast
        message={status === 'saved' && !toastSeen ? TEXT.saved : null}
        onDone={() => setToastSeen(true)}
      />
    </div>
  );
}
