export const useFileValidation = () => {
  const { show: showSnackbar } = useSnackbar()

  /** Drop files over the upload limit, telling the user when any were dropped. */
  const validate = (files: File[]): File[] => {
    const accepted = files.filter((f) => f.size <= CONSTRAINTS.FILE_MAX_SIZE)
    if (accepted.length < files.length) showSnackbar(MESSAGES.FILE_TOO_LARGE, 'error')
    return accepted
  }

  return { validate }
}
