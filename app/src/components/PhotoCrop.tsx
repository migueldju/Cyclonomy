export interface PhotoCropProps {
  uri: string | null;                              // foto elegida; null = cerrado
  onCancel: () => void;
  onError: () => void;                             // la foto no se puede leer
  onDone: (base64: string) => Promise<void>;       // JPEG cuadrado, en base64
}

/** Recorte de la foto de perfil. En Android y iOS lo hace el editor del propio selector: aquí no hay nada que enseñar. */
export function PhotoCrop(_: PhotoCropProps) {
  return null;
}
