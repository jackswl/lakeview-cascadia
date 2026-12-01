// HDB's June 2026 Lakeview Cascadia selection brochure, unit distribution
// (PDF pages 10–12) and storey plans (PDF pages 13–33).
// All ranges include both endpoints. Page numbers count from the PDF cover.
const ESTATE_UNITS = {
  "325A": {
    maxFloor: 35,
    stacks: {
      301: [{ from: 2, to: 35, type: "4-room" }],
      303: [{ from: 2, to: 35, type: "4-room" }],
      305: [{ from: 2, to: 24, type: "4-room" }],
      307: [{ from: 2, to: 24, type: "flexi-1" }],
      309: [{ from: 2, to: 24, type: "flexi-2" }],
      311: [{ from: 2, to: 24, type: "flexi-2" }],
      313: [{ from: 2, to: 35, type: "4-room" }],
      315: [{ from: 2, to: 35, type: "4-room" }],
    },
    plans: [
      { from: 2, to: 2, page: 13 },
      { from: 3, to: 3, page: 14 },
      { from: 4, to: 24, page: 15 },
      { from: 25, to: 25, page: 16 },
      { from: 26, to: 35, page: 17 },
    ],
  },
  "326A": {
    maxFloor: 40,
    stacks: {
      317: [{ from: 2, to: 40, type: "4-room" }],
      319: [{ from: 2, to: 24, type: "flexi-2" }],
      321: [{ from: 2, to: 24, type: "flexi-2" }],
      323: [{ from: 2, to: 40, type: "flexi-1" }],
      325: [{ from: 2, to: 40, type: "flexi-1" }],
      327: [{ from: 2, to: 40, type: "4-room" }],
      329: [{ from: 2, to: 40, type: "4-room" }],
      331: [
        { from: 2, to: 18, type: "rental" },
        { from: 19, to: 40, type: "flexi-2" },
      ],
      333: [
        { from: 2, to: 18, type: "rental" },
        { from: 19, to: 40, type: "flexi-2" },
      ],
      335: [{ from: 2, to: 40, type: "4-room" }],
      337: [{ from: 2, to: 40, type: "4-room" }],
    },
    plans: [
      { from: 2, to: 2, page: 18 },
      { from: 3, to: 3, page: 19 },
      { from: 4, to: 18, page: 20 },
      { from: 19, to: 24, page: 21 },
      { from: 25, to: 25, page: 22 },
      { from: 26, to: 40, page: 23 },
    ],
  },
  "326B": {
    maxFloor: 35,
    stacks: {
      339: [{ from: 2, to: 35, type: "4-room" }],
      341: [{ from: 2, to: 35, type: "flexi-2" }],
      343: [{ from: 2, to: 35, type: "4-room" }],
      345: [{ from: 2, to: 35, type: "4-room" }],
      347: [{ from: 2, to: 35, type: "4-room" }],
      349: [{ from: 2, to: 35, type: "4-room" }],
      351: [{ from: 2, to: 35, type: "4-room" }],
      353: [{ from: 2, to: 35, type: "flexi-2" }],
      355: [{ from: 2, to: 35, type: "flexi-2" }],
      357: [{ from: 2, to: 35, type: "flexi-2" }],
    },
    plans: [
      { from: 2, to: 2, page: 24 },
      { from: 3, to: 3, page: 25 },
      { from: 4, to: 35, page: 26 },
    ],
  },
  "327A": {
    maxFloor: 18,
    stacks: {
      359: [{ from: 2, to: 18, type: "flexi-2" }],
      361: [{ from: 2, to: 18, type: "flexi-2" }],
      363: [{ from: 2, to: 18, type: "flexi-2" }],
      365: [{ from: 2, to: 18, type: "4-room" }],
      367: [
        { from: 2, to: 9, type: "rental" },
        { from: 10, to: 18, type: "flexi-2" },
      ],
      369: [
        { from: 2, to: 9, type: "rental" },
        { from: 10, to: 18, type: "flexi-2" },
      ],
      371: [{ from: 2, to: 18, type: "4-room" }],
      373: [{ from: 2, to: 18, type: "4-room" }],
      375: [{ from: 2, to: 18, type: "4-room" }],
      377: [{ from: 2, to: 18, type: "4-room" }],
    },
    plans: [
      { from: 2, to: 2, page: 27 },
      { from: 3, to: 3, page: 28 },
      { from: 4, to: 9, page: 29 },
      { from: 10, to: 18, page: 30 },
    ],
  },
  "328A": {
    maxFloor: 18,
    stacks: {
      379: [{ from: 2, to: 18, type: "4-room" }],
      381: [{ from: 2, to: 18, type: "4-room" }],
      383: [{ from: 2, to: 18, type: "flexi-2" }],
      385: [{ from: 2, to: 18, type: "flexi-1" }],
      387: [{ from: 2, to: 18, type: "4-room" }],
      389: [{ from: 2, to: 18, type: "4-room" }],
      391: [{ from: 2, to: 18, type: "4-room" }],
      393: [{ from: 2, to: 18, type: "4-room" }],
    },
    plans: [
      { from: 2, to: 2, page: 31 },
      { from: 3, to: 3, page: 32 },
      { from: 4, to: 18, page: 33 },
    ],
  },
};
