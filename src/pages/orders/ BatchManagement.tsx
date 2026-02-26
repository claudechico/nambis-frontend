import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Eye } from 'lucide-react';

interface Order {
  order_id: number;
  batch_number: string;
  order_date: string;
  customer_name: string;
  product_name: string;
  truck_plate: string;
  truck_volume: number;
  order_status: string;
  rejection_reason?: string;
}

interface Batch {
  batch_number: string;
  orders: Order[];
  totalOrders: number;
  completedOrders: number;
  processedOrders: number;
  pendingOrders: number;
  processingOrders: number;
  batchStatus: string;
}

interface AuthData {
  data?: {
    customer_id?: number;
  };
}
interface RootState {
  auth: {
    token: string;
    role: string;
    data: AuthData;
  };
}

const BatchManagement = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { token, role, data } = useSelector((state: RootState) => state.auth);
  const navigate = useNavigate();

  // Fetch orders from the orders endpoint.
  const fetchOrders = async () => {
    try {
      const endpoint =
        role === 'customer'
          ? `/orders/customer/${data?.data?.customer_id}`
          : '/orders';
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders(response.data);
      setLoading(false);
    } catch (err) {
      setError('Failed to fetch orders');
      setLoading(false);
    }
  };

  // Group orders by batch number and compute summary info.
  const groupOrdersByBatch = (orders: Order[]): Batch[] => {
    const batchMap: { [key: string]: Order[] } = {};
    orders.forEach(order => {
      if (!batchMap[order.batch_number]) {
        batchMap[order.batch_number] = [];
      }
      batchMap[order.batch_number].push(order);
    });

    const batches: Batch[] = Object.keys(batchMap).map(batchNum => {
      const batchOrders = batchMap[batchNum];
      const totalOrders = batchOrders.length;
      // Combine both 'completed' and 'processed' as they represent the same status
      const completedOrders = batchOrders.filter(o => 
        o.order_status === 'completed' || o.order_status === 'processed'
      ).length;
      const pendingOrders = batchOrders.filter(o => o.order_status === 'pending').length;
      const processingOrders = batchOrders.filter(o => o.order_status === 'processing').length;

      // Determine batch status (example logic: completed if all orders are completed)
      let batchStatus = 'in_progress';
      if (completedOrders === totalOrders && totalOrders > 0) {
        batchStatus = 'completed';
      } else if (pendingOrders === totalOrders) {
        batchStatus = 'pending';
      } else if (processingOrders > 0) {
        batchStatus = 'processing';
      }

      return {
        batch_number: batchNum,
        orders: batchOrders,
        totalOrders,
        completedOrders,
        processedOrders: completedOrders, // Keep for backward compatibility but use completedOrders value
        pendingOrders,
        processingOrders,
        batchStatus,
      };
    });

    return batches;
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  // When orders update, regroup them into batches.
  useEffect(() => {
    if (orders.length > 0) {
      const groupedBatches = groupOrdersByBatch(orders);
      console.log('Grouped Batches:', groupedBatches);
      setBatches(groupedBatches);
    }
  }, [orders]);

  // Navigate to a batch details page. Note the updated path to include the dashboard prefix.
  const handleViewBatchDetails = (batchNumber: string) => {
    navigate(`/dashboard/batches/${batchNumber}`);
  };

  const getStatusIcon = (status: string) => {
    if (status === 'in_progress') {
      return <XCircle className="w-5 h-5 text-yellow-600" />;
    } else if (status === 'completed') {
      return <CheckCircle className="w-5 h-5 text-green-600" />;
    } else {
      return null;
    }
  };

  if (loading) return <div className="flex justify-center items-center h-64">Loading batches...</div>;
  if (error) return <div className="text-red-500 text-center">{error}</div>;

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-2xl font-bold text-gray-800 mt-4">Batch Management</h1>
      {batches.length === 0 ? (
        <div>No batches found.</div>
      ) : (
        <table className="min-w-full divide-y divide-gray-200 shadow-md rounded-lg overflow-hidden">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Batch Number</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Orders</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Completed</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Pending</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Processing</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {batches.map(batch => (
              <tr key={batch.batch_number}>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{batch.batch_number}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{batch.totalOrders}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{batch.processedOrders}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{batch.pendingOrders}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{batch.processingOrders}</td>
                <td className="px-6 py-4 whitespace-nowrap flex items-center">
                  {getStatusIcon(batch.batchStatus)}
                  <span className="ml-2 capitalize text-sm">{batch.batchStatus}</span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <button 
                    onClick={() => handleViewBatchDetails(batch.batch_number)}
                    className="text-gray-800 hover:text-gray-900 flex items-center bg-gray-200 hover:bg-gray-300 p-2 rounded-md"
                  >
                    <Eye className="w-5 h-5 mr-1" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default BatchManagement;
