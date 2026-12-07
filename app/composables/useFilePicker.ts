/**
 * A hidden `<input type="file">` opened from a button or menu. Bind `fileInputRef` and
 * `onFilesSelected` to the input; `onFiles` receives the files that passed validation.
 */
export function useFilePicker(onFiles: (files: File[]) => void | Promise<void>) {
  const { validate } = useFileValidation()
  const fileInputRef = ref<HTMLInputElement>()

  const openFilePicker = () => fileInputRef.value?.click()

  const onFilesSelected = async (e: Event) => {
    const input = e.target as HTMLInputElement
    const files = validate(Array.from(input.files || []))
    // Reset so picking the same file again still fires a change event
    input.value = ''
    if (files.length) await onFiles(files)
  }

  return { fileInputRef, openFilePicker, onFilesSelected }
}
