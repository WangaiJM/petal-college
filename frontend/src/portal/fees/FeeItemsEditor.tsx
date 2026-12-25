// The items of a fee structure or an invoice, with their total.
import { amountText, editsTotal, type ItemEdit } from "./feeOptions";

type Props = { items: ItemEdit[]; onChange: (items: ItemEdit[]) => void };

const FeeItemsEditor = ({ items, onChange }: Props) => {
  const update = (index: number, change: Partial<ItemEdit>) => onChange(items.map((item, i) => (i === index ? { ...item, ...change } : item)));

  return (
    <div className="fee-items portal-form__note">
      {items.map((item, index) => (
        <div key={index} className="fee-items__row">
          <input aria-label={`Item ${index + 1}`} value={item.name} placeholder="e.g. Tuition" maxLength={80} required onChange={(e) => update(index, { name: e.target.value })} />
          <input aria-label={`Amount ${index + 1}`} type="number" min={0} step={1} value={item.amount} placeholder="Amount" required onChange={(e) => update(index, { amount: e.target.value })} />
          <button type="button" className="link-button" onClick={() => onChange(items.filter((_, i) => i !== index))}>Remove</button>
        </div>
      ))}
      <p>
        <button type="button" className="link-button" onClick={() => onChange([...items, { name: "", amount: "" }])}>Add an item</button>
        <strong className="fee-items__total">Total: KES {amountText(editsTotal(items))}</strong>
      </p>
    </div>
  );
};

export default FeeItemsEditor;
