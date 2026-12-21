// Zakładka-przycisk „Dodaj”: w (tabs)/_layout.tsx jest `disabled`, więc nigdy się nie otwiera,
// a jej `tabPress` otwiera /listing/add. Plik musi istnieć, bo każda zakładka potrzebuje trasy.
export default function AddTabPlaceholder() {
  return null;
}
