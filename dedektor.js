// İnsan algılayıcı. Worker içinde çalışır; worker açılamazsa aynı dosya sayfada da çalışır.
(() => {
  const inWorker = typeof importScripts === 'function';
  let det;
  async function init(model) {
    const { ObjectDetector } = self.exports;
    det = await ObjectDetector.createFromOptions(
      { wasmLoaderPath: 'vision_wasm_internal.js', wasmBinaryPath: 'vision_wasm_internal.wasm' },
      { baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: 'CPU' },
        runningMode: 'IMAGE', scoreThreshold: 0.33, maxResults: 12,
        categoryAllowlist: ['person', 'bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe'] });
    // ilk çalıştırma yavaştır, oyun başlamadan ısıt
    det.detect(new ImageData(320, 320)); det.detect(new ImageData(320, 320));
  }
  // Kutuları 0..1 aralığında döndürür
  const find = img => det.detect(img).detections.map(d => {
    const b = d.boundingBox;
    return { x: b.originX / img.width, y: b.originY / img.height, w: b.width / img.width, h: b.height / img.height, tur: d.categories[0].categoryName, guven: d.categories[0].score };
  });
  if (!inWorker) { self.Dedektor = { init, find }; return; }
  self.exports = {}; self.module = { exports: self.exports };
  importScripts('vision.js');
  self.exports = self.module.exports;
  onmessage = async e => {
    try {
      if (e.data.model) { await init(e.data.model); postMessage({ ready: true }); }
      else { const t = performance.now(), boxes = find(e.data.img); e.data.img.close(); postMessage({ boxes, sure: performance.now() - t }); }
    } catch (err) { postMessage({ error: String(err && err.message || err) }); }
  };
})();
