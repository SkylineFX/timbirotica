/**
 * Stop for an option the script doesn't know. A typo such as --dryrun would
 * otherwise be ignored, and the script would save its changes.
 */
export function refuseUnknownOptions(known: readonly string[], args = process.argv.slice(2)): void {
  const unknown = args.filter((arg) => arg.startsWith('-') && !known.includes(arg))
  if (unknown.length > 0) {
    console.error(`Unknown option: ${unknown.join(', ')} (known: ${known.join(', ')})`)
    process.exit(1)
  }
}
