export const timingFields = {
  discussion: { label: "Thảo luận ban ngày", default: 60, min: 15, max: 300, step: 1 },
  night: { label: "Chọn kỹ năng ban đêm", default: 30, min: 10, max: 180, step: 1 },
  replay: { label: "Diễn hoạt ban đêm", default: 6.5, min: 2, max: 20, step: 0.5 }
};

function validSeconds(seconds, { min, max, step }) {
  return typeof seconds === "number" && Number.isFinite(seconds)
    && seconds >= min && seconds <= max && Number.isInteger(seconds / step);
}

export function roomTimings(values, strict = false) {
  return Object.fromEntries(Object.entries(timingFields).map(([phase, options]) => {
    const seconds = values?.[phase];
    if (strict && seconds !== undefined && !validSeconds(seconds, options)) {
      throw new RangeError(options.label + " phải từ " + options.min + " đến " + options.max + " giây.");
    }
    return [phase, validSeconds(seconds, options) ? seconds : options.default];
  }));
}
