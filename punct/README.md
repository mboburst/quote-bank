# Punctuation model

`model.onnx` and `words.txt` come from [punctuation-restoration-small](https://huggingface.co/Horizon-Labs/punctuation-restoration-small) by Horizon Labs, Apache License 2.0 (see `LICENSE` and `NOTICE`), a fine-tuned mmBERT-small (Johns Hopkins University CLSP, MIT).

Changes: only the word pieces that build common English words, names of this field and single letters are kept, and the weights are stored in 4 bits. It works for English text only.

`words.txt` has the single letters in the first line and then one join of two pieces in each line, the most common first. `bpe.js` reads it.
