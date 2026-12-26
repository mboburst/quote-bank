# Spelling and grammar models

- `bert.onnx`, `bert.txt`: [distilbert-base-uncased](https://huggingface.co/distilbert/distilbert-base-uncased) by Hugging Face, Apache License 2.0 (`LICENSE-distilbert.txt`), from the ONNX copy of [Xenova](https://huggingface.co/Xenova/distilbert-base-uncased). It says how well a word fits in its sentence.
- `enc.onnx`, `dec.onnx`, `t5.txt`: [t5-efficient-mini-grammar-correction](https://huggingface.co/visheratin/t5-efficient-mini-grammar-correction) by Alexander Visheratin, MIT License (`LICENSE-t5-mini.txt`), a fine-tuned [t5-efficient-mini](https://huggingface.co/google/t5-efficient-mini) by Google (Apache License 2.0). It writes a sentence once more without mistakes.

Changes: only the word pieces that build English words are kept, and the weights are stored in 4 bits.

`core.js` holds the rules. They take only small changes that are clearly better, never touch names, numbers, quotations, citations and formulas, and never add or remove a "not". It works for English text only.
