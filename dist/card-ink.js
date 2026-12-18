(() => {
  const layer = document.querySelector("#card-ink");
  if (!layer) return;

  const paper = layer.querySelector(".card-sky");
  // Source coordinates in the 2731×4096 card, selected between the gold paths
  // and large ornaments. Each crop retains the original small gold pigment flecks.
  const skyPatches = [
    [1156, 934], [1440, 930], [1210, 2876], [1506, 3002],
    [1388, 1044], [1843, 1186], [1394, 2902], [878, 932],
    [1658, 941], [1084, 3003], [1203, 1043],
  ];

  function createPaper(card, width, height) {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.25, 2048 / Math.max(width, height),
      Math.sqrt(2100000 / (width * height)));
    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.max(1, Math.round(height * ratio));
    const context = paper.getContext("2d", { alpha: false });
    if (!context) return false;

    paper.width = pixelWidth;
    paper.height = pixelHeight;
    const cardWidth = 126;
    const cardHeight = 84;
    const size = 0.70 * ratio;
    const patchWidth = Math.max(2, Math.round(cardWidth * size));
    const patchHeight = Math.max(2, Math.round(cardHeight * size));
    const overlap = Math.max(1, Math.round(Math.min(patchWidth, patchHeight) * 0.32));
    const rowHeight = patchHeight - overlap;
    const columnWidth = patchWidth - overlap;
    const tile = document.createElement("canvas");
    tile.width = patchWidth;
    tile.height = patchHeight;
    const tileContext = tile.getContext("2d");
    const strip = document.createElement("canvas");
    strip.width = pixelWidth;
    strip.height = patchHeight;
    const stripContext = strip.getContext("2d");
    if (!tileContext || !stripContext) return false;

    const xScale = card.naturalWidth / 2731;
    const yScale = card.naturalHeight / 4096;
    const leftFeather = tileContext.createLinearGradient(0, 0, overlap, 0);
    leftFeather.addColorStop(0, "transparent");
    leftFeather.addColorStop(1, "black");
    const topFeather = stripContext.createLinearGradient(0, 0, 0, overlap);
    topFeather.addColorStop(0, "transparent");
    topFeather.addColorStop(1, "black");
    tileContext.imageSmoothingQuality = "high";

    // Feather each new crop onto the previous one at its edges. Offset each strip
    // and vary its source order so the little marks do not form matching columns.
    for (let y = -overlap, row = 0; y < pixelHeight; y += rowHeight, row++) {
      stripContext.clearRect(0, 0, pixelWidth, patchHeight);
      const inset = (row * 31 + Math.floor(row / 3) * 13) % columnWidth;
      for (let x = -inset, column = 0; x < pixelWidth; x += columnWidth, column++) {
        const index = (row * 7 + column * 5 + Math.floor(column / 3) * 3
          + Math.floor(row / 4) * column * 7) % skyPatches.length;
        const [left, top] = skyPatches[index];
        tileContext.globalCompositeOperation = "copy";
        tileContext.drawImage(card, left * xScale, top * yScale, cardWidth * xScale,
          cardHeight * yScale, 0, 0, patchWidth, patchHeight);
        if (column) {
          tileContext.globalCompositeOperation = "destination-in";
          tileContext.fillStyle = leftFeather;
          tileContext.fillRect(0, 0, patchWidth, patchHeight);
        }
        stripContext.drawImage(tile, x, 0);
      }
      if (row) {
        stripContext.globalCompositeOperation = "destination-in";
        stripContext.fillStyle = topFeather;
        stripContext.fillRect(0, 0, pixelWidth, patchHeight);
        stripContext.globalCompositeOperation = "source-over";
      }
      context.drawImage(strip, 0, y);
    }

    const radius = Math.hypot(pixelWidth, pixelHeight) * 0.5;
    const shade = context.createRadialGradient(pixelWidth * 0.5, pixelHeight * 0.49, radius * 0.12,
      pixelWidth * 0.5, pixelHeight * 0.49, radius);
    shade.addColorStop(0, "#08132348");
    shade.addColorStop(0.62, "#0814266b");
    shade.addColorStop(1, "#070e1ba8");
    context.fillStyle = shade;
    context.fillRect(0, 0, pixelWidth, pixelHeight);
    return true;
  }

  let source;
  let paperSize;
  let loadPromise;

  function refreshPaper() {
    if (layer.hidden || !source) return;
    const width = layer.clientWidth;
    const height = layer.clientHeight;
    if (!width || !height || (paperSize?.width === width && paperSize.height === height)) return;
    if (createPaper(source, width, height)) paperSize = { width, height };
  }

  function prepare(image) {
    if (loadPromise) return loadPromise;
    const card = image ?? new Image();
    if (!image) {
      card.fetchPriority = "low";
      card.src = "assets/card-back-upscaled.webp";
    }
    loadPromise = card.decode().then(() => {
      source = card;
      refreshPaper();
    }).catch(() => {});
    return loadPromise;
  }

  function open() {
    layer.hidden = false;
    prepare();
    refreshPaper();
  }

  function close() {
    layer.hidden = true;
  }

  window.addEventListener("resize", refreshPaper);
  window.cardInk = { open, close, prepare };
})();
