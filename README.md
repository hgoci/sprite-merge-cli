# sprite-merge-cli

Turns a folder of standalone SVG icons into one sprite file made of `<symbol>`
elements, then prints a markdown index of the symbol ids it produced.

## Quick start

```sh
git clone https://github.com/hgoci/sprite-merge-cli
cd sprite-merge-cli
node --experimental-strip-types src/cli.ts icons/ --out sprite.svg
```

Sample index output:

```text
| icon | symbol id | viewBox |
| --- | --- | --- |
| arrow-left | icon-arrow-left | 0 0 24 24 |
| check | icon-check | 0 0 16 16 |
```

Reference the sprite once in your page:

```html
<svg><use href="/sprite.svg#icon-check"></use></svg>
```

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--out <file>` | `sprite.svg` | where the sprite is written |
| `--index <file>` | stdout | write the markdown index to a file |
| `--prefix <text>` | `icon` | prefix applied to every symbol id |
| `--title <text>` | empty | adds a `<title>` element to the sprite |
| `--dry-run` | off | print the sprite instead of writing it |
| `--help` | off | print usage |

## Input rules

- Only `*.svg` files directly inside the folder are read; subfolders are ignored.
- The `viewBox` attribute is copied as-is; when it is missing the tool falls back
  to `width`/`height` and builds `0 0 w h`.
- File names are lowercased and cleaned, so `Arrow Left.svg` becomes `arrow-left`.
- Files without an `<svg>` element, without a usable viewBox, or with a duplicate
  name are skipped with a note on stderr.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | sprite written, or printed with `--dry-run` |
| `1` | bad command line |
| `2` | no usable icons found |

## Tests

```sh
node --experimental-strip-types --test tests/
```
