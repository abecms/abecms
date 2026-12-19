import sharp from 'sharp'
import smartcrop from 'smartcrop'

// smartcrop image operations backed by sharp (replaces smartcrop-sharp,
// whose peer dependency pins an old sharp).
const imageOperations = {
  async open(src) {
    const image = sharp(src)
    const {width, height} = await image.metadata()
    return {width, height, _sharp: image}
  },
  async resample(image, width, height) {
    return {width: ~~width, height: ~~height, _sharp: image._sharp.clone()}
  },
  async getData(image) {
    const data = await image._sharp
      .resize(image.width, image.height, {kernel: sharp.kernel.cubic})
      .ensureAlpha()
      .raw()
      .toBuffer()
    if (data.length !== image.width * image.height * 4) {
      throw new Error('unexpected data length ' + data.length)
    }
    return new smartcrop.ImgData(image.width, image.height, data)
  },
}

export function crop(src, options = {}) {
  return smartcrop.crop(src, {...options, imageOperations})
}
