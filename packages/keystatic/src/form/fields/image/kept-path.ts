// FORK (devinchaloux): an upload field keeps a path it can't load.
//
// A file or image field reads its file from the folder the entry owns: for a
// field with `directory` inside a content component, that is
// `<directory>/<slug>/`. A value pointing anywhere else (a file shared between
// pages, say `/papers/talk.pdf` beside `public/papers/<slug>/`) finds no file,
// and upstream then parsed it as empty: the field opened blank and the next
// save wrote the path away. Now the field keeps such a path as it was written.
// It shows it by name, a save writes it back unchanged, and the editor never
// writes or deletes that file, because the entry doesn't own it. Choosing a
// file replaces it with an upload in the entry's folder, as upstream; Remove
// clears the path and leaves the file alone.

export type AssetValue = {
  data: Uint8Array;
  extension: string;
  filename: string;
  /**
   * FORK (devinchaloux): set when the value names a file the entry doesn't
   * own, so it wasn't loaded. `data` is then empty, and a save writes this
   * path back as it is.
   */
  keptPath?: string;
};

export function keptAsset(value: string): AssetValue {
  const filename = value.slice(value.lastIndexOf('/') + 1);
  return {
    data: new Uint8Array(0),
    filename,
    extension: filename.match(/\.([^.]+$)/)?.[1] ?? '',
    keptPath: value,
  };
}
