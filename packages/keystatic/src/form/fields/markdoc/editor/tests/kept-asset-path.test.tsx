/** @vitest-environment jsdom */
// FORK (devinchaloux): an upload field in a content component keeps a path
// whose file the entry didn't load (form/fields/image/kept-path.ts).
import { expect, test } from 'vitest';
import { Node } from 'prosemirror-model';
import { markdocToProseMirror } from '../markdoc/parse';
import { proseMirrorToMarkdoc } from '../markdoc/serialize';
import { format, parse } from '#markdoc';
import { createEditorSchema, getEditorSchema } from '../schema';
import { editorOptionsToConfig } from '../../config';
import { block } from '../../../../../content-components';
import { fields } from '../../../../..';
import { deserializeValue, toSerialized } from '../props-serialization';

const entryFields = {
  original: fields.file({
    label: 'Original',
    directory: 'public/papers',
    publicPath: '/papers/',
  }),
  picture: fields.image({
    label: 'Picture',
    directory: 'public/images',
    publicPath: '/images/',
  }),
};

const schema = createEditorSchema(
  editorOptionsToConfig({}),
  { entry: block({ label: 'Entry', schema: entryFields }) },
  false
);

const pdf = new Uint8Array([37, 80, 68, 70]);
const png = new Uint8Array([137, 80, 78, 71]);

// What the entry loader hands the editor: each directory's files, relative to
// the folder the entry owns (`<directory>/<slug>/`).
function open(
  markdoc: string,
  owned: Record<string, Record<string, Uint8Array>> = {}
) {
  const otherFiles = new Map(
    Object.entries(owned).map(([dir, files]) => [
      dir,
      new Map(Object.entries(files)),
    ])
  );
  return markdocToProseMirror(
    parse(markdoc),
    schema,
    new Map(),
    otherFiles,
    'cv'
  );
}

function save(doc: Node) {
  const extraFiles = new Map<string, Uint8Array>();
  const otherFiles = new Map<string, Map<string, Uint8Array>>();
  const markdoc = format(
    proseMirrorToMarkdoc(doc, {
      extraFiles,
      otherFiles,
      schema: getEditorSchema(doc.type.schema),
      slug: 'cv',
    })
  );
  return { markdoc, otherFiles };
}

function entryProps(doc: Node) {
  let props: any;
  doc.descendants(node => {
    if (node.type.name === 'entry') props = node.attrs.props;
  });
  return props;
}

const shared =
  '{% entry original="/papers/talk.pdf" picture="/images/shared.png" /%}\n';

test('a path outside the entry folder survives open and save', () => {
  const doc = open(shared);
  const { markdoc, otherFiles } = save(doc);
  expect(markdoc).toBe(shared);
  // The entry doesn't own those files, so a save writes none.
  expect(otherFiles.size).toBe(0);
});

test('the form sees a kept path by name, and Done keeps it', () => {
  const props = entryProps(open(shared));
  const value = deserializeValue(props, entryFields) as any;
  expect(value.original).toMatchObject({
    filename: 'talk.pdf',
    extension: 'pdf',
    keptPath: '/papers/talk.pdf',
  });
  expect(value.picture).toMatchObject({
    filename: 'shared.png',
    keptPath: '/images/shared.png',
  });
  // Done serializes the form's value back onto the node.
  expect(toSerialized(value, entryFields)).toEqual(props);
});

test('a file in the entry folder still loads, and saves where it was', () => {
  const owned =
    '{% entry original="/papers/cv/talk.pdf" picture="/images/cv/figure.png" /%}\n';
  const doc = open(owned, {
    'public/papers': { 'talk.pdf': pdf },
    'public/images': { 'figure.png': png },
  });
  const value = deserializeValue(entryProps(doc), entryFields) as any;
  expect(value.original.data).toEqual(pdf);
  expect(value.original.keptPath).toBeUndefined();
  expect(value.picture.data).toEqual(png);

  const { markdoc, otherFiles } = save(doc);
  expect(markdoc).toBe(owned);
  expect(otherFiles.get('public/papers')?.get('talk.pdf')).toEqual(pdf);
  expect(otherFiles.get('public/images')?.get('figure.png')).toEqual(png);
});

test('choosing a file replaces a kept path with an upload', () => {
  const props = entryProps(open(shared));
  const value = deserializeValue(props, entryFields) as any;
  const replaced = toSerialized(
    {
      ...value,
      original: { data: pdf, filename: 'new.pdf', extension: 'pdf' },
    },
    entryFields
  );
  expect(replaced.value).toMatchObject({ original: '/papers/new.pdf' });
  expect(replaced.extraFiles).toContainEqual({
    path: 'new.pdf',
    parent: 'public/papers',
    contents: pdf,
  });
});

test('Remove clears a kept path', () => {
  const props = entryProps(open(shared));
  const value = deserializeValue(props, entryFields) as any;
  const cleared = toSerialized({ ...value, original: null }, entryFields);
  expect((cleared.value as any).original).toBeUndefined();
  expect(cleared.extraFiles).toEqual([]);
});
