import { fixPath } from '../../../app/path-utils';
import { AssetFormField } from '../../api';
import { FieldDataError } from '../error';
import { getSrcPrefix } from '../image/getSrcPrefix';
import { AssetValue, keptAsset } from '../image/kept-path';
import { RequiredValidation, assertRequired } from '../utils';
import { FileFieldInput } from '#field-ui/file';

export function file<IsRequired extends boolean | undefined>({
  label,
  directory,
  validation,
  description,
  publicPath,
  transformFilename,
}: {
  label: string;
  directory?: string;
  validation?: { isRequired?: IsRequired };
  description?: string;
  publicPath?: string;
  /**
   * This function will only be used when `fields.file` is used in a field like `fields.markdoc`/`fields.mdx`.
   *
   * When used outside of editor fields, this function will **not** be used. Instead only the extension of the uploaded file is used and the start of the filename is based on the field key.
   */
  transformFilename?: (originalFilename: string) => string;
} & RequiredValidation<IsRequired>): AssetFormField<
  AssetValue | null,
  AssetValue | (IsRequired extends true ? never : null),
  string | (IsRequired extends true ? never : null)
> {
  return {
    kind: 'form',
    formKind: 'asset',
    label,
    Input(props) {
      return (
        <FileFieldInput
          label={label}
          description={description}
          validation={validation}
          transformFilename={transformFilename}
          {...props}
        />
      );
    },
    defaultValue() {
      return null;
    },
    filename(value, args) {
      if (typeof value === 'string') {
        return value.slice(getSrcPrefix(publicPath, args.slug).length);
      }
      return undefined;
    },
    parse(value, args) {
      if (value === undefined) {
        return null;
      }
      if (typeof value !== 'string') {
        throw new FieldDataError('Must be a string');
      }
      if (args.asset === undefined) {
        // FORK (devinchaloux): keep a path whose file the entry didn't load,
        // rather than parse it as empty and save it away (kept-path.ts).
        return value === '' ? null : keptAsset(value);
      }
      return {
        data: args.asset,
        filename: value.slice(getSrcPrefix(publicPath, args.slug).length),
        extension: value.match(/\.([^.]+$)/)?.[1] ?? '',
      };
    },
    validate(value) {
      assertRequired(value, validation, label);
      return value;
    },
    serialize(value, args) {
      if (value === null) {
        return { value: undefined, asset: undefined };
      }
      // FORK (devinchaloux): a kept path is written back as it was, and no
      // file is written, so none is deleted either.
      if (value.keptPath !== undefined) {
        return { value: value.keptPath, asset: undefined };
      }
      const filename = args.suggestedFilenamePrefix
        ? args.suggestedFilenamePrefix + '.' + value.extension
        : value.filename;
      return {
        value: `${getSrcPrefix(publicPath, args.slug)}${filename}`,
        asset: { filename, content: value.data },
      };
    },
    directory: directory ? fixPath(directory) : undefined,
    reader: {
      parse(value) {
        if (typeof value !== 'string' && value !== undefined) {
          throw new FieldDataError('Must be a string');
        }
        const val = value === undefined ? null : value;
        assertRequired(val, validation, label);
        return val;
      },
    },
  };
}
