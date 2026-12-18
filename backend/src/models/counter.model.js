const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
      trim: true,
    },
    seq: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Atomically increment and return the next sequence number for a named counter.
 * If the counter document does not exist yet and a `seedFloor` provider is supplied,
 * seeds the counter safely above any pre-existing records before incrementing.
 *
 * @param {string} counterKey
 * @param {() => Promise<number>} [getSeedFloor]
 * @returns {Promise<number>}
 */
counterSchema.statics.getNextSequence = async function (counterKey, getSeedFloor) {
  const existing = await this.findById(counterKey).lean();
  if (!existing && typeof getSeedFloor === 'function') {
    const floor = Math.max(0, Number(await getSeedFloor()) || 0);
    await this.findOneAndUpdate(
      { _id: counterKey },
      { $setOnInsert: { seq: floor } },
      { upsert: true, new: true }
    );
  }

  const updated = await this.findOneAndUpdate(
    { _id: counterKey },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );

  return updated.seq;
};

const Counter = mongoose.model('Counter', counterSchema);

module.exports = Counter;
