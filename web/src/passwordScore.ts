import { zxcvbn, zxcvbnOptions } from "@zxcvbn-ts/core";
import { dictionary, adjacencyGraphs } from "@zxcvbn-ts/language-common";
import { dictionary as english, translations } from "@zxcvbn-ts/language-en";

zxcvbnOptions.setOptions({
  dictionary: { ...dictionary, ...english },
  graphs: adjacencyGraphs,
  translations,
});

export function estimate(value: string) {
  return zxcvbn(value.slice(0, 128), ["lifeos"]).score;
}
