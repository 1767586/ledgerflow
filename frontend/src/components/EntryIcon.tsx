import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  BookOutlined,
  CarOutlined,
  CoffeeOutlined,
  CreditCardOutlined,
  GiftOutlined,
  HomeOutlined,
  MedicineBoxOutlined,
  PhoneOutlined,
  ShopOutlined,
  ShoppingOutlined,
  SmileOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import type { TransactionItem } from '../api/types';

// Presentation only: unknown user-created categories always keep the direction marker.
const categories = new Map([
  ['餐饮', CoffeeOutlined],
  ['交通', CarOutlined],
  ['购物', ShoppingOutlined],
  ['工资', WalletOutlined],
  ['兼职', CreditCardOutlined],
  ['日用', ShopOutlined],
  ['娱乐', SmileOutlined],
  ['学习', BookOutlined],
  ['红包', GiftOutlined],
  ['住房', HomeOutlined],
  ['医疗', MedicineBoxOutlined],
  ['通讯', PhoneOutlined],
]);
export function EntryIcon({ item }: { item: Pick<TransactionItem, 'type' | 'categoryName'> }) {
  const income = item.type === 'INCOME';
  const Icon = categories.get(item.categoryName) ?? (income ? ArrowDownOutlined : ArrowUpOutlined);
  return (
    <span className={`tx-symbol ${income ? 'income' : 'outgoing'}`} aria-hidden="true">
      <Icon />
    </span>
  );
}
