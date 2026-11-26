// .doc (Word 97-2003): ambil teks dengan word-extractor (hanya jalur OLE; tanpa fs)
const { Buffer } = require('buffer');
const WordOleExtractor = require('word-extractor/lib/word-ole-extractor');
const BufferReader = require('word-extractor/lib/buffer-reader');
window.DocText = {
  async extract(arrayBuffer) {
    const buf = Buffer.from(arrayBuffer);
    if (buf.readUInt16BE(0) !== 0xd0cf) throw new Error('Bukan berkas .doc');
    const ex = new WordOleExtractor();
    const reader = new BufferReader(buf);
    const d = await ex.extract(reader);
    return { body: d.getBody(), headers: d.getHeaders ? d.getHeaders({ includeFooters: false }) : '', footnotes: d.getFootnotes(), endnotes: d.getEndnotes() };
  }
};
