# Philosophy Atlas in Persian

A Persian-language philosophy encyclopedia and interactive course. Open several branches of the concept map at once, follow lessons, browse thinkers and primary texts, and take quizzes with immediate feedback. Search matches Persian and English names. Open map branches, reading progress, and quiz scores are saved in your browser.

**Live site:** [Philosophy Atlas in Persian](https://alinazariii.github.io/philosophy-fa/)

## Run locally

Use Node.js 20 or later. From the repository root, run:

```sh
npm run check
python3 -m http.server 8080 --directory dist
```

Open [localhost:8080](http://localhost:8080/). The build uses Node.js built-ins and the checked-in corpus. The site loads full entries and quizzes on demand and serves its Persian font locally.

## Publish an update

GitHub Pages publishes from the root of the [`gh-pages` branch](https://github.com/AliNazariii/philosophy-fa/tree/gh-pages). On `main`, run `npm run check`, then replace the contents of `gh-pages` with the contents of `dist/`, including `.nojekyll`. Commit and push the updated branch. Asset URLs work under the repository subpath.

## Update the content

The app builds from the Persian corpus in `data/fa.json`. The English source corpus in `data/source.json` preserves the original article and quiz identifiers, links, and correct-answer indices. Articles link to their source material. An AI-assisted bilingual editorial pass compared the full Persian corpus with the English source. Additional checks focused on philosophical terminology, the meaning of each quiz option, and the alignment between answer keys and explanations.

The Persian edition clarifies an ambiguous question about deductive soundness and corrects a question on the role of psychological connectedness and continuity in Parfit’s account of personal identity. [Argument and Argumentation](https://plato.stanford.edu/archives/spr2024/entries/argument/) · [Reasons and Persons, p. 262](https://eclass.uoa.gr/modules/document/file.php/PHS688/Metaphysics_Bibliography/Parfit%20Reasons%20and%20Persons.pdf)

To refresh the English corpus, run `node scripts/import-source.mjs`. To update the translation, run `node scripts/translate.mjs` with `OPENROUTER_API_KEY` in the environment, or set `TRANSLATION_PROVIDER=ollama` to use a local model. Run `node scripts/translate.mjs --help` for options. Review the translation diff and run `npm run check` to validate the structure and internal links. These import and translation tools are used only when maintaining content.

## Attribution

The interface copy and educational content are adapted from Noesis by Omar Obeidat under CC BY 4.0. This adaptation translates the content into Persian and changes its formatting and data structure. The Persian interface is independently implemented. Entries credit the editions and translations used for quotations. [Noesis](https://noesisphilosophy.org/about) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

The [Vazirmatn](https://github.com/rastikerdar/vazirmatn) font is distributed under the SIL Open Font License. The license text is in `assets/OFL-Vazirmatn.txt`.
