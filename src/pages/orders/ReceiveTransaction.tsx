import React, { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import axios from 'axios';

interface Transaction {
  PumpID: number;
  CustomerName: string;
  TIN: number;
  PlateNo: string;
  BatchNo: string;
  DiscountRate: number;
  DiscountTotal: number;
  Volume: number;
  Amount: number;
  Price: number;
  ReceptDateTime: string;
  Receiptcode: string;
}

const ReceiveTransaction = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();
  const [transaction, setTransaction] = useState<Transaction | null>(
    // If the navigation state has the transaction, use it
    location.state?.transaction || null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // If transaction wasn't passed via navigation state, fetch it using orderId.
    if (!transaction && orderId) {
      const fetchTransaction = async () => {
        setLoading(true);
        try {
          const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders/transactions/${orderId}`);
          setTransaction(response.data);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (err) {
          setError('Failed to load transaction');
        } finally {
          setLoading(false);
        }
      };
      fetchTransaction();
    }
  }, [orderId, transaction]);

  if (loading) return <div className="p-4">Loading transaction details...</div>;
  if (error) return <div className="p-4 text-red-500">{error}</div>;
  if (!transaction) return <div className="p-4">No transaction data available.</div>;

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4 mt-4">Transaction Details</h1>
      <div className="bg-white shadow-md rounded-lg p-6">
        <p><strong>Pump ID:</strong> {transaction.PumpID}</p>
        <p><strong>Customer Name:</strong> {transaction.CustomerName}</p>
        <p><strong>TIN:</strong> {transaction.TIN}</p>
        <p><strong>Plate No:</strong> {transaction.PlateNo}</p>
        <p><strong>Batch No:</strong> {transaction.BatchNo}</p>
        <p><strong>Discount Rate:</strong> {transaction.DiscountRate}%</p>
        <p><strong>Discount Total:</strong> {transaction.DiscountTotal}</p>
        <p><strong>Volume:</strong> {transaction.Volume} L</p>
        <p><strong>Amount:</strong> {transaction.Amount}</p>
        <p><strong>Price:</strong> {transaction.Price}</p>
        <p><strong>Receipt Date/Time:</strong> {transaction.ReceptDateTime}</p>
        <p><strong>Receipt Code:</strong> {transaction.Receiptcode}</p>
      </div>
    </div>
  );
};

export default ReceiveTransaction;
