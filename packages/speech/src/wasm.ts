type Pointer = number;
type Alloc = (size: number) => Pointer;
type Free = (pointer: Pointer, size: number) => void;

/** A new instance with its own memory, and the functions of `tinyasr.wasm` that are used. */
export const openWasm = (code: Uint8Array<ArrayBuffer>) => {
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(code), {
    env: { now: () => performance.now() / 1000 },
  });
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller says the signature
  const find = <Signature>(name: string): Signature => {
    const found = exports[name];
    if (typeof found !== "function") {
      throw new Error(`tinyasr.wasm has no function ${name}`);
    }
    return found as Signature;
  };
  const memory = exports.memory as WebAssembly.Memory;
  // Read the buffer each time: it is replaced when the memory grows.
  const bytes = (): Uint8Array => new Uint8Array(memory.buffer);
  const asrAlloc = find<Alloc>("tinyasr_alloc");
  const put = (data: Uint8Array, alloc: Alloc = asrAlloc): Pointer => {
    const pointer = alloc(data.length);
    bytes().set(data, pointer);
    return pointer;
  };

  return {
    asr: {
      alloc: asrAlloc,
      finish: find<(file: Pointer) => void>("tinyasr_file_finish"),
      free: find<Free>("tinyasr_dealloc"),
      freeFile: find<(file: Pointer) => void>("tinyasr_file_free"),
      load: find<
        (
          model: Pointer,
          modelSize: number,
          voice: Pointer,
          voiceSize: number,
          error: Pointer,
          errorSize: number,
        ) => Pointer
      >("tinyasr_load"),
      newFile:
        find<
          (
            model: Pointer,
            language: Pointer,
            beam: number,
            error: Pointer,
            errorSize: number,
          ) => Pointer
        >("tinyasr_file_new"),
      next: find<(file: Pointer) => Pointer>("tinyasr_file_next"),
      push: find<(file: Pointer, sound: Pointer, samples: number) => void>("tinyasr_file_push"),
    },
    lid: {
      alloc: find<Alloc>("tinylid_alloc"),
      detect:
        find<
          (
            model: Pointer,
            sound: Pointer,
            samples: number,
            candidates: Pointer,
            language: Pointer,
            languageSize: number,
            probability: Pointer,
          ) => number
        >("tinylid_detect"),
      free: find<Free>("tinylid_dealloc"),
      load: find<(model: Pointer, size: number) => Pointer>("tinylid_load"),
      setVoice: find<(model: Pointer, voice: Pointer, size: number) => number>("tinylid_set_vad"),
    },
    memory,
    put,
    putText: (text: string, alloc?: Alloc): Pointer =>
      put(new TextEncoder().encode(`${text}\0`), alloc),
    /** A returned text is only valid until the next call, so it is copied at once. */
    readText: (pointer: Pointer): string => {
      const all = bytes();
      return new TextDecoder().decode(all.slice(pointer, all.indexOf(0, pointer)));
    },
  };
};

export const bytesOf = ({ buffer, byteLength, byteOffset }: Float32Array): Uint8Array =>
  new Uint8Array(buffer, byteOffset, byteLength);
