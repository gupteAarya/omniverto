// Positions in the 120 × 96 illustration, relative to its centre.
// Keep placement on the outer group so movement follows the part's local axes.
function part(shape: string, x = 0, y = 0, angle = 0, scale = 1, motion = "") {
  return {
    shape,
    placement: `translate(${x} ${y}) rotate(${angle}) scale(${scale})`,
    motion,
  };
}
const squeeze = [
  part("shrink", -43, 1, 0, 0.84, "translateX(8px)"),
  part("shrink", 43, 1, 180, 0.84, "translateX(8px)"),
];
const snip = part(
  "snips",
  14,
  11,
  18,
  0.94,
  "translateY(-12px) rotate(-14deg)",
);
const brackets = part("brackets", 0, 1, 0, 1, "scale(.84)");
const fan = [
  part("pink-frame", 18, -8, 11, 0.82, "translate(6px,-4px) rotate(7deg)"),
  part("pink-frame", 0, 0, 0, 0.86),
  part("pink-frame", -14, 8, -10, 0.9, "translate(-6px,3px) rotate(-6deg)"),
];
function conversion(source: string, target: string) {
  return [
    part(source, -18, -6, -12, 0.85, "translate(-6px,-2px) rotate(-7deg)"),
    part(target, 16, 5, 8, 0.95, "translate(5px,1px) rotate(6deg)"),
    part("point", -14, 21, 0, 0.8, "translateX(14px)"),
  ];
}
export const scenes: Record<string, ReturnType<typeof part>[]> = {
  merge: [
    part("red-page", -14, -2, -16, 0.94, "translateX(13px) rotate(12deg)"),
    part("pdf", 10, 2, 9, 0.95, "translateX(-9px) rotate(-12deg)"),
    part("clip", -12, -22, -7, 0.92, "translateY(6px)"),
  ],
  split: [
    part("tear-top", -7, -19, -9, 1, "translate(-3px,-4px) rotate(-5deg)"),
    part("tear-bottom", 7, 21, 8, 1, "translate(3px,4px) rotate(5deg)"),
  ],
  pdfCompress: [part("accordion", 0, 2, -5, 1, "scaleX(.69) scaleY(1.08)")],
  pdf: [
    part("snapshot", -17, -11, -14, 0.83, "translate(12px,6px) rotate(10deg)"),
    part("postcard", -21, 9, 7, 0.87, "translate(13px,-4px) rotate(-8deg)"),
    part("red-page", 18, 2, 9, 0.93, "translateX(-8px) rotate(-7deg)"),
  ],
  render: [
    part("red-page", -13, -4, -11, 0.93),
    part("postcard", 16, -8, 15, 0.9, "translateY(-7px) rotate(10deg)"),
    part("snapshot", 8, 15, -6, 0.96, "translate(-10px,2px) rotate(-8deg)"),
  ],
  sign: [
    part("signed", -8, 0, -9, 1.04),
    part("pen", 24, -6, 35, 1.07, "translate(8px,-5px) rotate(12deg)"),
  ],
  pdfEdit: [
    part("pdf", -6, 1, 7, 1.03),
    part("pencil", 17, 6, 47, 1.2, "translate(-9px,2px) rotate(-9deg)"),
  ],
  organise: [
    part("red-page", -21, 3, -14, 0.87, "translate(-4px,2px) rotate(-8deg)"),
    part("pdf", 20, 3, 14, 0.87, "translate(4px,2px) rotate(8deg)"),
    part("signed", 0, -3, 0, 0.84, "translateY(-8px)"),
  ],
  protect: [
    part("red-page", -9, -1, -8),
    part("shackle", 21, -1, 0, 1, "translateY(5px)"),
    part("lock-body", 21, 22, 0, 1.05, "translateY(-2px)"),
  ],
  unlock: [
    part("pdf", 9, 0, 10),
    part("shackle", -29, -4, -35, 0.94, "translate(-3px,-8px) rotate(-20deg)"),
    part("lock-body", -18, 22, -9, 1.05, "rotate(6deg)"),
  ],
  pdfRotate: [
    part("pdf", 0, 1, 17, 0.87, "rotate(90deg)"),
    part("turn", 0, 1, 0, 0.94, "rotate(32deg)"),
    part("turn", 0, 1, 180, 0.94, "rotate(32deg)"),
  ],
  pdfMark: [
    part("pdf", -12, 4, -12, 0.93),
    part("stamp", 18, -4, 14, 1.17, "translate(-9px,13px) rotate(-15deg)"),
  ],

  vConvert: [
    part("movie", 0, 11, -6, 0.96),
    part("clap", -1, -15, -6, 0.96),
    part("clap", -5, -29, -21, 0.96, "translate(-2px,5px) rotate(15deg)"),
  ],
  vCompress: [
    part("strip", 11, 14, 32, 0.79, "translateX(-10px) scaleX(.8)"),
    part("reel", -12, -6, -10, 1, "rotate(96deg)"),
  ],
  trim: [part("strip", -4, -3, -9, 1, "translateX(-5px)"), snip],
  vCrop: [
    part("postcard", 0, 0, 0, 1.17, "scale(1.13)"),
    part("play", 0, 0, 0, 0.77),
    brackets,
  ],
  vResize: [
    part("frame", 0, 0, 0, 1.12),
    part("movie", -10, 7, 0, 0.74, "translate(12px,-10px) scale(1.32)"),
    part("expand", 0, 0, 0, 1.08, "scale(1.1)"),
  ],
  vMerge: [
    part("strip", -13, -11, -13, 0.8, "translate(10px,10px) rotate(13deg)"),
    part("movie", 14, 10, 10, 0.92, "translate(-10px,-7px) rotate(-10deg)"),
  ],
  vRotate: [
    part("movie", 0, 0, -16, 0.85, "rotate(90deg)"),
    part("turn", 0, 0, -15, 1, "rotate(58deg)"),
  ],
  vAudio: [
    part("strip", -8, -4, -10, 0.9),
    part("note", 21, 10, 9, 1.08, "translateY(-16px) rotate(9deg)"),
  ],
  vFrames: [
    part("movie", -20, -14, -13, 0.76, "translate(-5px,-2px) rotate(-7deg)"),
    part("snapshot", 1, -2, 0, 0.9),
    part("postcard", 18, 12, 11, 0.94, "translate(4px,4px) rotate(5deg)"),
  ],
  vSpeed: [
    part("dial", 0, 1),
    part("needle", 0, 8, 0, 1, "rotate(48deg)"),
    part("fast", 0, 26, 0, 0.63, "translateX(7px)"),
  ],
  vMute: [
    part("movie", -6, -4, -9),
    part("speaker", 17, 14, 0, 0.92, "scale(.8)"),
    part("mute", 17, 11, 0, 0.98, "scale(1.12)"),
  ],

  aConvert: [
    part("disc", 14, -4, 0, 1, "translateX(6px) rotate(80deg)"),
    part("sleeve", -16, 5, -11, 0.99, "translateX(-5px)"),
  ],
  aCompress: [part("wave", 0, 0, 0, 0.98, "scaleX(.51)"), ...squeeze],
  aTrim: [part("wave", -5, -4, -6, 1.08, "scaleX(.8)"), snip],
  aMerge: [
    part("beat", -29, 1, 0, 1.19, "translateX(9px)"),
    part("wave", 20, 0, 0, 0.76, "translateX(-6px) scaleY(1.3)"),
  ],
  aVolume: [
    part("speaker", -16, 0, -10, 1.26, "rotate(7deg)"),
    part("sound", 29, -5, -10, 1, "translateX(5px) scale(1.13)"),
  ],
  aSpeed: [
    part("tape", -3, -4, -9, 1.05, "skewX(-8deg)"),
    part("fast", 16, 18, 0, 0.97, "translateX(10px)"),
  ],

  gif: [...fan, part("star", -14, 4, -10, 0.78, "rotate(72deg) scale(1.12)")],
  gCompress: [part("heart", 0, 0, -6, 1.29, "scale(.76)"), ...squeeze],
  gResize: [
    part("frame", 0, 0, 0, 1.14),
    part("star", 0, 0, 9, 1.03, "rotate(-12deg) scale(1.32)"),
    part("expand", 0, 0, 0, 1.06, "scale(1.12)"),
  ],
  gCrop: [part("bloom", 0, 0, 8, 1.25, "rotate(60deg)"), brackets],
  gVideo: [
    part("pink-frame", -12, -3, -11, 1.04),
    part("play", -12, -5, -11, 0.89, "scale(1.18)"),
    part("clap", 8, 20, 9, 0.96, "rotate(-14deg) translateY(-4px)"),
  ],
  gFrames: [
    part("pink-frame", -30, 5, -9, 0.64, "translateY(-10px)"),
    part("heart", -30, 4, -9, 0.44, "translateY(-14px)"),
    part("pink-frame", 28, 5, 9, 0.64, "translateY(-10px)"),
    part("heart", 28, 4, 9, 0.44, "translateY(-14px)"),
    part("pink-frame", 0, -7, 0, 0.76, "translateY(12px)"),
    part("heart", 0, -9, 0, 0.66, "translateY(12px) scale(1.1)"),
  ],

  wordPDF: conversion("word", "red-page"),
  pdfWord: conversion("red-page", "word"),
  excelPDF: conversion("table", "pdf"),
  pdfExcel: conversion("red-page", "table"),
  slidesPDF: [
    part("slide", -11, -10, -7, 0.96, "translateX(-5px) rotate(-5deg)"),
    part("pdf", 21, 8, 11, 0.87, "translateY(-12px) rotate(-9deg)"),
  ],
  scan: [
    part("signed", 0, -6, 0, 0.93, "translateY(20px)"),
    part("scanner", 0, 22),
    part("laser", 0, -9, 0, 1, "translateY(20px)"),
  ],

  zip: [
    part("folder", 0, 0, -6),
    part("flap", 1, 9, -6),
    part("zipper", 5, 3, -6, 1, "translateY(-9px)"),
  ],
  unzip: [
    part("folder", 0, 6, 3, 0.96),
    part("word", -12, -5, -12, 0.83, "translateY(-9px) rotate(-8deg)"),
    part("postcard", 12, -5, 15, 0.88, "translateY(-14px) rotate(6deg)"),
    part("flap", 0, 20, 3, 0.99, "translateY(3px) scaleY(.8)"),
  ],
  archive: [
    part("box", 0, 6),
    part("point", -21, -22, 0, 1.17, "translateX(22px)"),
    part("shrink", 20, -9, 180, 1.18, "translateX(21px)"),
  ],
  rename: [
    part("label", -4, -14, -9, 1, "translateX(-6px)"),
    part("label", 1, 16, 5, 1, "translateX(5px)"),
    part("pencil", 24, -3, 25, 1.06, "rotate(-8deg) translateY(7px)"),
  ],
  qr: [
    part("qr-code", -4, -2, -8, 1.03, "rotate(8deg)"),
    part("plus", 26, 21, 0, 1, "rotate(90deg)"),
  ],
  qrRead: [
    part("qr-code", 0, 0, 0, 0.93),
    part("brackets", 0, 0, 0, 1.07, "scale(.9)"),
    part("laser", 0, -15, 0, 1.16, "translateY(27px)"),
  ],
  inspect: [
    part("signed", -9, -1, -11, 1),
    part("lens", 9, 3, 0, 0.98, "translate(-12px,-10px) scale(1.15)"),
  ],
};
