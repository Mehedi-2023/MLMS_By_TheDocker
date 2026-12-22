import type { jsPDF } from 'jspdf';

/** Where the last autoTable ended, so the next block can start below it. */
export function lastTableEnd(doc: jsPDF): number {
  return (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
}
