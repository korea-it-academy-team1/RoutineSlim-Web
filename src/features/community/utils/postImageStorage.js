const STORE = "post-images";

function openImageDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("routineslim-community", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: ["member", "postId"] });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withImageStore(mode, operation) {
  const database = await openImageDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = operation(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function readPostImages(member) {
  const range = IDBKeyRange.bound([member, ""], [member, "\uFFFF"]);
  const records = await withImageStore("readonly", (store) => store.getAll(range));
  return new Map(records.map(({ postId, images }) => [postId, images]));
}

export function writePostImages(member, id, images) {
  const postId = String(id);
  return withImageStore("readwrite", (store) =>
    images.length ? store.put({ member, postId, images }) : store.delete([member, postId]),
  );
}

export function isPostImage(src) {
  return typeof src === "string" && /^data:image\/(png|jpeg|gif);base64,/.test(src);
}
