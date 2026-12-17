import { useLocalSearchParams } from 'expo-router';
import { TransactionForm } from '@/features/transactions/TransactionForm';

export default function EditTransaction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TransactionForm id={id} />;
}
