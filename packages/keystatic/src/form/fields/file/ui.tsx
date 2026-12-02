import { ButtonGroup, ActionButton, Button } from '@keystar/ui/button';
import { FieldDescription, FieldLabel, FieldMessage } from '@keystar/ui/field';
import { Flex } from '@keystar/ui/layout';
import { TextField } from '@keystar/ui/text-field';

import { useIsInDocumentEditor } from '../document/DocumentEditor';
import { useId, useReducer } from 'react';
import { FormFieldInputProps } from '../../api';
import { getUploadedFile, useObjectURL } from '../image/ui';
import { AssetValue } from '../image/kept-path';
import { LabelRow, useHelpAsTooltip } from '../field-help';

// TODO: button labels ("Choose file", "Remove", "Download") need i18n support
export function FileFieldInput(
  props: FormFieldInputProps<AssetValue | null> & {
    label: string;
    description: string | undefined;
    validation: { isRequired?: boolean } | undefined;
    transformFilename: ((originalFilename: string) => string) | undefined;
  }
) {
  const { value } = props;
  const [blurred, onBlur] = useReducer(() => true, false);
  const isInEditor = useIsInDocumentEditor();
  const objectUrl = useObjectURL(
    value === null || value.keptPath !== undefined ? null : value.data,
    undefined
  );
  // FORK (devinchaloux): a kept path downloads from where it's served.
  const downloadUrl = value?.keptPath ?? objectUrl;
  const labelId = useId();
  const descriptionId = useId();
  const asTooltip = useHelpAsTooltip();
  return (
    <Flex
      aria-describedby={
        props.description && !asTooltip ? descriptionId : undefined
      }
      aria-labelledby={labelId}
      direction="column"
      gap="medium"
      role="group"
    >
      <LabelRow description={props.description}>
        <FieldLabel
          id={labelId}
          elementType="span"
          isRequired={props.validation?.isRequired}
        >
          {props.label}
        </FieldLabel>
      </LabelRow>
      {props.description && !asTooltip && (
        <FieldDescription id={descriptionId}>
          {props.description}
        </FieldDescription>
      )}
      <ButtonGroup>
        <ActionButton
          onPress={async () => {
            const file = await getUploadedFile('');
            if (file) {
              props.onChange({
                data: file.content,
                filename: props.transformFilename
                  ? props.transformFilename(file.filename)
                  : file.filename,
                extension: file.filename.match(/\.([^.]+$)/)?.[1] ?? '',
              });
            }
          }}
        >
          Choose file
        </ActionButton>
        {value !== null && (
          <>
            <ActionButton
              prominence="low"
              onPress={() => {
                props.onChange(null);
                onBlur();
              }}
            >
              Remove
            </ActionButton>
            {downloadUrl && (
              <Button
                href={downloadUrl}
                download={value.filename}
                prominence="low"
              >
                Download
              </Button>
            )}
          </>
        )}
      </ButtonGroup>
      {/* FORK (devinchaloux): a path the entry doesn't own, shown as it is
          and saved back unchanged (kept-path.ts). */}
      {value?.keptPath !== undefined && (
        <TextField
          label="Path"
          isReadOnly
          description="A file this entry links to but doesn't store. Saving leaves it as it is; Choose file uploads a new one."
          value={value.keptPath}
        />
      )}
      {isInEditor && value !== null && value.keptPath === undefined && (
        <TextField
          label="Filename"
          onChange={filename => {
            props.onChange({ ...value, filename });
          }}
          value={value.filename}
        />
      )}
      {(props.forceValidation || blurred) &&
        props.validation?.isRequired &&
        value === null && (
          <FieldMessage>{props.label} is required</FieldMessage>
        )}
    </Flex>
  );
}
