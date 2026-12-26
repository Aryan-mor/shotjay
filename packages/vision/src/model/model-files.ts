/** SigLIP 2 base by Google (Apache 2.0), in the form that ONNX Runtime reads. */
const REPOSITORY = "onnx-community/siglip2-base-patch16-224-ONNX";
/** One fixed version, so that the vectors of a library always come from the same model. */
const REVISION = "dedd1e35000301332db9d8d769b3c0f9d5af72ad";

const MODEL_FOLDER = `siglip2-base-patch16-224-${REVISION.slice(0, 7)}`;

/** How a download is checked: by its SHA-256, or by the id that git gives its content. */
type Checksum = { gitBlob?: never; sha256: string } | { gitBlob: string; sha256?: never };

export type ModelFile = Checksum & {
  name: string;
  size: number;
  url: string;
};

const modelFile = (place: string, size: number, sha256: string): ModelFile => ({
  name: place.split("/").at(-1) ?? place,
  sha256,
  size,
  url: `https://huggingface.co/${REPOSITORY}/resolve/${REVISION}/${place}`,
});

export const PICTURE_MODEL = modelFile(
  "onnx/vision_model_fp16.onnx",
  186_039_516,
  "a1959f7bd3993a607e48839f6d01e25b876fe76afda301b028b78eef68aabd95",
);
export const TEXT_MODEL = modelFile(
  "onnx/text_model_quantized.onnx",
  283_438_275,
  "3a0603d3a00c05a80a6ded4743c16aaac7b1e62cdcc7e362e7ce418659b96400",
);
export const TOKENIZER = modelFile(
  "tokenizer.json",
  34_363_039,
  "cb9140fae3ac5122c972d37adf83e1248471a38147ad76f8215c8872c6fd8322",
);
export const TOKENIZER_CONFIG = modelFile(
  "tokenizer_config.json",
  47_240,
  "7c3a247599e741bceba1a3fe0285aea88d1044dc1fad2caa1e48cdd9fd25f630",
);

const MODEL_FILES: readonly ModelFile[] = [PICTURE_MODEL, TEXT_MODEL, TOKENIZER, TOKENIZER_CONFIG];

export interface Model {
  files: readonly ModelFile[];
  /** Its own folder, next to those of the other models. */
  folder: string;
  /** For messages, as in "The search model". */
  name: string;
  /** For a model of which only some files are needed, for example one for each language. */
  select?: (chosen: readonly string[]) => readonly ModelFile[];
}

export const SEARCH_MODEL: Model = {
  files: MODEL_FILES,
  folder: MODEL_FOLDER,
  name: "search model",
};

/** YuNet (MIT) and SFace (Apache 2.0) from OpenCV Zoo, at one fixed version. */
const ZOO_REVISION = "48b10fa505aeb51fbd127fc60a5c660040e823b7";

const zooFile = (place: string, size: number, sha256: string): ModelFile => ({
  name: place.split("/").at(-1) ?? place,
  sha256,
  size,
  url: `https://media.githubusercontent.com/media/opencv/opencv_zoo/${ZOO_REVISION}/models/${place}`,
});

export const FACE_DETECTOR = zooFile(
  "face_detection_yunet/face_detection_yunet_2026may.onnx",
  229_738,
  "ebafce4e3c118d6554634be5c27ab333b4c047a9a8c3faf1d7cf93101c22f0f0",
);
export const FACE_RECOGNIZER = zooFile(
  "face_recognition_sface/face_recognition_sface_2021dec.onnx",
  38_696_353,
  "0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79",
);

export const FACE_MODEL: Model = {
  files: [FACE_DETECTOR, FACE_RECOGNIZER],
  folder: `faces-${ZOO_REVISION.slice(0, 7)}`,
  name: "face model",
};
