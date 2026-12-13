import { useCallback, useState } from "react";

export function useSubscriptionEditor(setSubscriptions) {
  const [editor, setEditor] = useState(null);

  const openEditor = useCallback((subscription = null) => {
    setEditor({ subscription });
  }, []);

  function closeEditor() {
    setEditor(null);
  }

  const editorProps = editor && {
    subscription: editor.subscription,
    onClose: closeEditor,
    onSaved(saved) {
      setSubscriptions((subscriptions) =>
        editor.subscription
          ? subscriptions.map((subscription) =>
              subscription.id === saved.id ? saved : subscription,
            )
          : [saved, ...subscriptions],
      );
      closeEditor();
    },
  };

  return { openEditor, editorProps };
}
