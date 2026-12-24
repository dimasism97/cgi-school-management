/** Sheets ease out when they come in and accelerate when they leave. With the entry curve reversed in time the last
 *  20 px of a closing sheet lingered at the edge of the screen and looked stuck. */
export const SHEET_OUT = { duration: 0.24, ease: [0.4, 0, 1, 1] as [number, number, number, number] };
export const DIM_OUT = { duration: 0.2 };
