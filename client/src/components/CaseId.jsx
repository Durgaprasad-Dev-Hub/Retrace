import { Copy } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';

export default function CaseId({ value }) {
  const toast = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast('Case ID copied.');
    } catch {
      toast('The case ID could not be copied.', 'error');
    }
  }
  return <button type="button" className="case-id inline-flex items-center gap-2 label" onClick={copy} aria-label={`Copy case ID ${value}`} title="Copy case ID">{value}<Copy size={13} strokeWidth={1.5} aria-hidden="true" /></button>;
}
