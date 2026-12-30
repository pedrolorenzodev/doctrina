import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web/wasm";

export type Embedder = (text: string) => Promise<Float32Array>;

const maxTokens = 128;

function inputTensor(length: number, valueAt: (index: number) => number): ort.Tensor {
  return new ort.Tensor(
    "int64",
    BigInt64Array.from({ length }, (_, index) => BigInt(valueAt(index))),
    [1, length],
  );
}

function normalizedMean(states: Float32Array, tokenCount: number): Float32Array {
  const dimensions = states.length / tokenCount;
  const mean = new Float32Array(dimensions);
  for (let index = 0; index < states.length; index++) mean[index % dimensions]! += states[index]!;
  const norm = Math.hypot(...mean) || 1;
  return mean.map((value) => value / norm);
}

export async function loadEmbedder(modelDir: string): Promise<Embedder> {
  const [model, tokenizerText, tokenizerConfigText] = await Promise.all([
    readFile(/* turbopackIgnore: true */ join(modelDir, "model_int8.onnx")),
    readFile(/* turbopackIgnore: true */ join(modelDir, "tokenizer.json"), "utf8"),
    readFile(/* turbopackIgnore: true */ join(modelDir, "tokenizer_config.json"), "utf8"),
  ]);
  const tokenizer = new Tokenizer(JSON.parse(tokenizerText), JSON.parse(tokenizerConfigText));
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(model, {
    executionProviders: ["wasm"],
    enableCpuMemArena: false,
    enableMemPattern: false,
  });
  return async (text) => {
    const { ids } = tokenizer.encode(text, { truncation: true, max_length: maxTokens });
    const output = await session.run({
      input_ids: inputTensor(ids.length, (index) => ids[index]!),
      attention_mask: inputTensor(ids.length, () => 1),
      token_type_ids: inputTensor(ids.length, () => 0),
    });
    return normalizedMean(output.last_hidden_state!.data as Float32Array, ids.length);
  };
}
