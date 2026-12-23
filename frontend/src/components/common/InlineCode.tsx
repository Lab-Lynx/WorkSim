/** Shows the parts between backticks as code. Everything else stays plain text. */
export default function InlineCode({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {text.split('`').map((part, index) =>
        index % 2 === 1 ? (
          <code key={index} className="font-mono text-[0.9em]">
            {part}
          </code>
        ) : (
          part
        )
      )}
    </>
  );
}
