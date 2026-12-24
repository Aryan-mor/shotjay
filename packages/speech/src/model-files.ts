import { DEFAULT_LANGUAGES, type Language } from "@packages/db/speech/languages";
import type { Model, ModelFile } from "@packages/vision/model/model-files";

/** One fixed version, so that all files of a library are heard by the same models. */
const REVISION = "39021c5372df3d311c9968583c60331e03ab097b";

type Checksum = { gitBlob: string } | { sha256: string };

/** Kept as downloaded, and unpacked when they are loaded. */
const modelFile = (name: string, size: number, checksum: Checksum): ModelFile => ({
  ...checksum,
  name,
  size,
  url: `https://github.com/dkaraush/tinyasr/raw/${REVISION}/models/${name}`,
});

interface Recognizer {
  file: ModelFile;
  /** The languages for which this file is used. */
  languages: readonly Language[];
}

const recognizer = (
  codes: string,
  checksum: Checksum,
  size: number,
  languages: readonly Language[],
): Recognizer => ({ file: modelFile(`${codes}.tzf.gz`, size, checksum), languages });

/** Every language has one file here. Some files hold several languages. */
export const RECOGNIZERS: readonly Recognizer[] = [
  recognizer(
    "en-fa",
    { sha256: "026ec5da9f9eede7619f2c18e1fe2766a389dd6368f998572d2edc7cb9e36411" },
    30_111_631,
    ["fa", "en"],
  ),
  recognizer("am", { gitBlob: "16a7dd25be899759c681947841406842d7687f32" }, 36_730_123, ["am"]),
  recognizer("ar", { gitBlob: "e5b5af55e1ffcb6a8810ac80c3f84070c519e02d" }, 31_288_207, ["ar"]),
  recognizer("be", { gitBlob: "4511fad2161cfce94c09f848f9a7ce9930f0c2af" }, 36_771_925, ["be"]),
  recognizer(
    "bg-sr-hr-bs-sl-mk",
    { gitBlob: "b9ac452fb4267758da0232cb4420d6fa2fa7e804" },
    36_792_926,
    ["bg", "sr", "hr", "bs", "sl", "mk"],
  ),
  recognizer("bn", { gitBlob: "ee34ebaeaf5d2688142e9a1fb9daab21744f19a0" }, 35_834_382, ["bn"]),
  recognizer("el", { gitBlob: "5818dac493899ecc51719473660717419e3ff072" }, 35_845_004, ["el"]),
  recognizer("en-es-it-pt", { gitBlob: "fa7fd4dd5521159511303a93b307cef17dfbd7b7" }, 32_201_841, [
    "es",
    "it",
    "pt",
  ]),
  recognizer("en-km", { gitBlob: "d27d2c9df9ecf6fdb60a7a4f5a08e22a402c2264" }, 30_127_841, ["km"]),
  recognizer("en-ru-uk", { gitBlob: "b3c9fc7d8f0270eaeae847dfb85d43e81450308f" }, 33_400_935, [
    "ru",
    "uk",
  ]),
  recognizer("fr-de", { gitBlob: "12ade73014b8d33d2b7b12fa23b8e8fd5e9180e0" }, 32_274_593, [
    "fr",
    "de",
  ]),
  recognizer(
    "gu-bn-pa-si-or-as",
    { gitBlob: "55dd275c1bdfaf5ed1d01f5681bac8d145a0c1f2" },
    38_290_793,
    ["gu", "pa", "si", "or", "as"],
  ),
  recognizer("he", { gitBlob: "31950e1a4d12af7f8964f91aefaf7d0b8449eb45" }, 37_799_563, ["he"]),
  recognizer("hi-mr-ur", { gitBlob: "27176a4e7ca0cb5f1b4fe709a5c60c257c372aeb" }, 31_845_599, [
    "hi",
    "mr",
    "ur",
  ]),
  recognizer("hu-fi-et", { gitBlob: "06470ed242f8447ce4fbd9ff5474ab6a1bc18161" }, 37_774_766, [
    "hu",
    "fi",
    "et",
  ]),
  recognizer("id-ms", { gitBlob: "e62b09365ba24bfeb475a8704dd6c37104669bf6" }, 31_307_751, [
    "id",
    "ms",
  ]),
  recognizer("ja", { gitBlob: "72c82e4d2acc91d8a00adabec8f50d2e7c1266e4" }, 38_764_152, ["ja"]),
  recognizer("ka-hy", { gitBlob: "912d07579523bce90740b97f6c34507873ecd3dd" }, 36_813_389, [
    "ka",
    "hy",
  ]),
  recognizer("kk-ky", { gitBlob: "2c7ee4f5d434a94861f4b47bc2fa406a59605ee1" }, 37_766_871, [
    "kk",
    "ky",
  ]),
  recognizer("ko", { gitBlob: "f9bdfb76ffc02fc10a2ae16b1b759f62f5679b08" }, 37_771_646, ["ko"]),
  recognizer("ku", { gitBlob: "de6b8d4792a4e1aaaba0ccf8cc228ff0fa72f65a" }, 36_787_172, [
    "ku-Kurmanji",
    "ku-Sorani",
  ]),
  recognizer("lt-lv", { gitBlob: "86b59bf69fd4cba0d93dbf651f8c6f20320f57d8" }, 36_807_639, [
    "lt",
    "lv",
  ]),
  recognizer("mn", { gitBlob: "a41a44c3da359041fa0ba9e0a9220cd4bd11a799" }, 36_715_471, ["mn"]),
  recognizer("my", { gitBlob: "43675ed1906ef782fd3e6638925d9512b7a50d9a" }, 35_838_550, ["my"]),
  recognizer(
    "nl-sv-no-da-is-af",
    { gitBlob: "3899856af968762647f00c6d296a93497e87b93b" },
    38_278_216,
    ["nl", "sv", "no", "da", "is", "af"],
  ),
  recognizer("pl-cs-sk", { gitBlob: "793fdfaa21522e330f0e2d62b8bd8154be4d40df" }, 31_813_790, [
    "pl",
    "cs",
    "sk",
  ]),
  recognizer("ro-sq", { gitBlob: "46092b338d97dc2892daa5025f33ea5ce5cccf6c" }, 36_809_390, [
    "ro",
    "sq",
  ]),
  recognizer("ta-te-kn-ml", { gitBlob: "023013fca051f4992c716fc187a42eb3ffd15deb" }, 38_749_394, [
    "ta",
    "te",
    "kn",
    "ml",
  ]),
  recognizer("tg", { gitBlob: "4890e8659d226ac50c34392eb592f522c1387aa7" }, 36_742_404, ["tg"]),
  recognizer("th-lo", { gitBlob: "63c26a1290c918b402e7cb198f3a9e934bc73ff5" }, 36_804_890, [
    "th",
    "lo",
  ]),
  recognizer("tk", { gitBlob: "4747052681da3087fc354083ac8924fad98e2e24" }, 36_778_359, ["tk"]),
  recognizer("tr-az", { gitBlob: "1aaa2c366bd33dc6d269f126d5704a2b4aecc2c7" }, 31_313_514, [
    "tr",
    "az",
  ]),
  recognizer("tt-ba", { gitBlob: "a1416247f9cfb009222f5ae4fe6ee2463b132fdb" }, 37_754_690, [
    "tt",
    "ba",
  ]),
  recognizer("uz", { gitBlob: "c401f86636f691edb358866ac1deafed68cc812f" }, 34_192_850, ["uz"]),
  recognizer("vi", { gitBlob: "eeb9ddeb0ea627bf6e808eb1381d3c5a2d6fd790" }, 36_794_081, ["vi"]),
  recognizer("yue", { gitBlob: "072482a3ba57013df0d1028769ff7af8dfa1e42d" }, 39_728_127, ["yue"]),
  recognizer("zh", { gitBlob: "ba43ae0609a817720c61a403bf7f7dd3039740b4" }, 37_248_441, ["zh"]),
];

/** The file that recognizes a language. */
export const recognizerFile = (language: string): ModelFile => {
  const found = RECOGNIZERS.find(({ languages }) => languages.some((one) => one === language));
  if (!found) {
    throw new Error(`There is no speech model for the language "${language}"`);
  }
  return found.file;
};

export const LANGUAGE_FILE = modelFile("tinylid.bin.gz", 3_878_012, {
  sha256: "3c5a84e8ef21c8245f07a9fe1f3ea2c0bf1366b2a2db7ecc26668d491ecf8e79",
});
/** Silero VAD, which finds where someone speaks. */
export const VOICE_FILE = modelFile("silero_vad.onnx.gz", 1_936_861, {
  sha256: "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
});

/** What it takes to hear these languages. */
export const speechFiles = (languages: readonly string[]): readonly ModelFile[] => [
  ...new Set(languages.map(recognizerFile)),
  LANGUAGE_FILE,
  VOICE_FILE,
];

export const SPEECH_MODEL: Model = {
  files: speechFiles(DEFAULT_LANGUAGES),
  folder: `tinyasr-${REVISION.slice(0, 7)}`,
  name: "speech model",
  select: speechFiles,
};
