import React, { useEffect, useState, ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { CheckCircle, Save, X, Plus, Trash, Eye, Pencil, Upload, Download, FileSpreadsheet, Loader2, Info, Calendar, Filter, Clock } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { Tooltip } from '../../components/Tooltip';
import Select from 'react-select';
import * as XLSX from 'xlsx';

interface Order {
  order_status: string; // Fixed: should be string, not ReactNode
  truck_plate: string;
  order_id: number;
  batch_number: string;
  customer_name: string;
  product_name: string;
  truck_platno?: string;
  truck_volume: number;
  transaction_volume?: number; // Volume received from PTS so far; order completed when >= truck_volume
  status?: string; // Keep for backward compatibility
  order_date: string;
  rejection_reason?: string;
  product_id?: number;
  truck_id?: number;
  expected_total?: number;
}

interface Product {
  product_id: number;
  product_name: string;
  price: number;
}

interface Truck {
  truck_id?: number;
  platno: string;
  status: string;
  volume?: string;
  driver_id?: number;
  driver_name?: string;
  driver_phone?: string;
}

interface RootState {
  auth: {
    token: string;
    role: string;
    data: any;
  };
}

interface SelectOption {
  value: string;
  label: string;
  count?: number;
}

const OrderList = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  
  // Add state for batch number filter
  const [batchOptions, setBatchOptions] = useState<SelectOption[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<SelectOption | null>(null);

  // Add advanced filter states
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [orderDate, setOrderDate] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<SelectOption | null>(null);
  const [showTodayOnly, setShowTodayOnly] = useState(false);

  // Add pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(50);
  
  // New order form state
  const [products, setProducts] = useState<Product[]>([]);
  const [formData, setFormData] = useState({
    productId: ''
  });
  const [trucks, setTrucks] = useState<{ truck_id?: number; platno: string; volume: string; driver_name?: string; driver_mobile?: string }[]>([
    { platno: '', volume: '', driver_name: '', driver_mobile: '' }
  ]);
  const [allTrucks, setAllTrucks] = useState<Truck[]>([]);
  const [newOrderError, setNewOrderError] = useState('');
  const [dateRangeStart, setDateRangeStart] = useState('');
  const [dateRangeEnd, setDateRangeEnd] = useState('');

  // Add new state for edit modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);

  // Add state for view modal
  const [showViewModal, setShowViewModal] = useState(false);
  const [viewingOrder, setViewingOrder] = useState<Order | null>(null);

  // Add state for cancel modal
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');

  // Add state for delete modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [deleteError, setDeleteError] = useState('');

  // Excel import state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importError, setImportError] = useState('');
  const [importLoading, setImportLoading] = useState(false);

  const { role, data, token } = useSelector((state: RootState) => state.auth);
  const navigate = useNavigate();
console.log('the all order displayed are',orders);
  // Fetch orders
  const fetchOrders = async () => {
    try {
      // For managers, use customer_id from token; for customers, use their own ID
      const customerId = role === 'manager' ? data?.data?.customer_id || data?.customer_id : (role === 'customer' ? data?.data?.customer_id : null);
      const endpoint =
        (role === 'customer' || role === 'manager')
          ? `/orders/customer/${customerId}`
          : '/orders';
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders(response.data);
      
      // Count orders per batch number
      const batchCounts: Record<string, number> = {};
      response.data.forEach((order: Order) => {
        if (order.batch_number) {
          batchCounts[order.batch_number] = (batchCounts[order.batch_number] || 0) + 1;
        }
      });
      
      // Extract unique batch numbers for the filter with counts
      const uniqueBatches = Array.from(new Set(response.data.map((order: Order) => order.batch_number)))
        .map(batch => ({
          value: batch as string,
          label: `${batch} (${batchCounts[batch as string]} orders)`,
          count: batchCounts[batch as string]
        }));
      setBatchOptions(uniqueBatches);

      // Extract unique statuses for the filter
      const statusCounts: Record<string, number> = {};
      response.data.forEach((order: Order) => {
        const status = order.order_status || order.status || 'pending';
        statusCounts[status] = (statusCounts[status] || 0) + 1;
      });

      // Status options will be defined in the component
      
      setLoading(false);
    } catch (err) {
      setError('Failed to fetch orders');
      setLoading(false);
    }
  };

  // Fetch products for new order form
  const fetchProducts = async () => {
    try {
      const productsRes = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/products`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setProducts(productsRes.data);
    } catch (err) {
      setNewOrderError('Failed to fetch products');
    }
  };

  // Fetch all trucks for selection/search
  const fetchTrucks = async () => {
    try {
      const trucksRes = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/trucks`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setAllTrucks(trucksRes.data);
    } catch (err) {
      console.error('Failed to fetch trucks');
    }
  };

  
  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    if (showModal) {
      fetchProducts();
      fetchTrucks();
    }
  }, [showModal]);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedBatch, selectedStatus, orderDate, searchTerm]);

  // Handle order form input changes
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  // Handle truck input changes
  const handleTruckChange = (index: number, e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const newTrucks = [...trucks];
    newTrucks[index] = {
      ...newTrucks[index],
      [e.target.name]: e.target.value
    };
    setTrucks(newTrucks);
  };

  // Allow selecting an existing truck from a dropdown (searchable by plate number)
  const handleSelectTruck = (index: number, truckId: string) => {
    const selectedTruck = allTrucks.find(truck => truck.truck_id?.toString() === truckId);
    if (selectedTruck) {
      const newTrucks = [...trucks];
      newTrucks[index] = {
        truck_id: selectedTruck.truck_id,
        platno: selectedTruck.platno,
        volume: selectedTruck.volume || '',
        // Auto-populate driver info from truck's assigned driver
        driver_name: selectedTruck.driver_name || '',
        driver_mobile: selectedTruck.driver_phone || ''
      };
      setTrucks(newTrucks);
    }
  };

  // Add new truck entry
  const addTruck = () => {
    setTrucks([...trucks, { platno: '', volume: '', driver_name: '', driver_mobile: '' }]);
  };

  // Remove a truck entry
  const removeTruck = (index: number) => {
    const newTrucks = trucks.filter((_, idx) => idx !== index);
    setTrucks(newTrucks);
  };

  // Add function to handle edit button click
  const handleEditClick = async (order: Order) => {
    try {
      // Fetch products and trucks
      const [productsRes, trucksRes] = await Promise.all([
        axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/products`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/trucks`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      setProducts(productsRes.data);
      setAllTrucks(trucksRes.data);

      // Set editing order data
      setEditingOrder(order);
      setFormData({
        productId: String(order.product_id || '')
      });
      
      // Set trucks data
      setTrucks([{
        truck_id: order.truck_id,
        platno: order.truck_plate || '',
        volume: order.truck_volume?.toString() || ''
      }]);
      
      setShowEditModal(true);
    } catch (err) {
      setNewOrderError('Failed to fetch data for editing');
      console.error('Error fetching edit data:', err);
    }
  };

  // Separate view order function
  const handleViewOrder = (order: Order) => {
    setViewingOrder(order);
    setShowViewModal(true);
  };

  // Handle cancel order click
  const handleCancelOrderClick = (order: Order) => {
    setCancellingOrder(order);
    setCancelReason('');
    setCancelError('');
    setShowCancelModal(true);
  };

  // Handle cancel order submission
  const handleCancelOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.patch(`${import.meta.env.VITE_ROUTE_API_URL}/orders/${cancellingOrder?.order_id}/cancel`, {
        reason: cancelReason
      }, {
        headers: {
          Authorization: `Bearer ${token}`
        },
      });
      
      setShowCancelModal(false);
      setCancellingOrder(null);
      setCancelReason('');
      setCancelError('');
      fetchOrders();
    } catch (err: any) {
      setCancelError(err.response?.data?.message || 'Failed to cancel order');
    }
  };

  // Handle delete order click
  const handleDeleteOrderClick = (order: Order) => {
    setDeletingOrder(order);
    setDeleteError('');
    setShowDeleteModal(true);
  };

  // Handle delete order submission
  const handleDeleteOrder = async () => {
    try {
      await axios.delete(`${import.meta.env.VITE_ROUTE_API_URL}/orders/${deletingOrder?.order_id}`, {
        headers: {
          Authorization: `Bearer ${token}`
        },
      });
      
      setShowDeleteModal(false);
      setDeletingOrder(null);
      setDeleteError('');
      fetchOrders();
    } catch (err: any) {
      setDeleteError(err.response?.data?.message || 'Failed to delete order');
    }
  };

  // Handle Excel file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        setImportFile(file);
        setImportError('');
      } else {
        setImportError('Please select a valid Excel file (.xlsx or .xls)');
        setImportFile(null);
      }
    }
  };

  // Download sample Excel template
  const downloadSampleTemplate = () => {
    const sampleData = [
      {
        'Product ID': 1,
        'Plate Number': 'T123ABC',
        'Volume (Liters)': 100
      },
      {
        'Product ID': 1,
        'Plate Number': 'T456DEF',
        'Volume (Liters)': 150
      }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Orders');
    
    // Set column widths
    ws['!cols'] = [
      { wch: 12 }, // Product ID
      { wch: 15 }, // Plate Number
      { wch: 18 }  // Volume
    ];

    XLSX.writeFile(wb, 'Order_Import_Template.xlsx');
  };

  // Handle Excel import
  const handleExcelImport = async () => {
    if (!importFile) {
      setImportError('Please select an Excel file');
      return;
    }

    setImportLoading(true);
    setImportError('');

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet);

          // Validate and format data
          const orders = jsonData.map((row: any) => {
            const productId = parseInt(row['Product ID'] || row['product_id'] || row['ProductID']);
            const platno = String(row['Plate Number'] || row['plate_number'] || row['PlateNumber'] || row['platno']).trim();
            const volume = parseFloat(row['Volume (Liters)'] || row['volume'] || row['Volume'] || row['volume_liters']);

            if (!productId || !platno || !volume) {
              throw new Error(`Invalid row: Product ID, Plate Number, and Volume are required`);
            }

            return {
              product_id: productId,
              platno: platno,
              volume: volume
            };
          });

          // Send to backend
          const response = await axios.post(
            `${import.meta.env.VITE_ROUTE_API_URL}/orders/import-excel`,
            { orders },
            {
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            }
          );

          setShowImportModal(false);
          setImportFile(null);
          fetchOrders();
          alert(`Successfully imported ${response.data.created || orders.length} orders`);
        } catch (err: any) {
          setImportError(err.response?.data?.message || err.message || 'Failed to import orders');
        } finally {
          setImportLoading(false);
        }
      };

      reader.readAsArrayBuffer(importFile);
    } catch (err: any) {
      setImportError(err.message || 'Failed to read Excel file');
      setImportLoading(false);
    }
  };

  // Modify handleSubmit to handle both new and edit cases
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingOrder) {
        await axios.put(`${import.meta.env.VITE_ROUTE_API_URL}/orders/update_orders/${editingOrder.order_id}`, {
          product_id: parseInt(formData.productId),
          // batch_number is not editable - keep existing one
          truck_id: trucks[0].truck_id,
          volume: parseFloat(trucks[0].volume)
        }, {
          headers: {
            Authorization: `Bearer ${token}`
          },
        });
        
        setShowEditModal(false);
        setEditingOrder(null);
        fetchOrders();
      } else {
        const trucksData = trucks.map(truck => ({
          platno: truck.platno,
          volume: parseFloat(truck.volume),
          driver_name: truck.driver_name || null,
          driver_mobile: truck.driver_mobile || null
        }));

        await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/orders`, {
          product_id: parseInt(formData.productId),
          // batch_number is auto-generated by backend, don't send it
          trucks: trucksData,
          customer_id: data?.data?.id || data?.data?.customer_id
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }

      fetchOrders();
      setFormData({ productId: '' });
      setTrucks([{ platno: '', volume: '', driver_name: '', driver_mobile: '' }]);
      setNewOrderError('');
      setShowModal(false);
    } catch (err: any) {
      setNewOrderError(
        (err.response?.data?.message || 'Failed to process order') +
        (err.response?.data?.reason ? `, ${err.response.data.reason}` : '')
      );
    }
  };

  // Submit new order with truck data
  const viewOrder = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setOrders(response.data);
    } catch (err: any) {
      setError('Failed to fetch orders');
    }
  };

  // Add this function to convert trucks to select options
  const getTruckOptions = (): SelectOption[] => {
    return allTrucks.map(truck => ({
      value: truck.truck_id.toString(),
      label: truck.platno
    }));
  };

  // Add a function to handle batch filter changes
  const handleBatchFilterChange = (selected: SelectOption | null) => {
    setSelectedBatch(selected);
  };

  // Custom format for the Select component
  const formatOptionLabel = ({ value, count }: SelectOption) => (
    <div className="flex justify-between items-center">
      <span>{value}</span>
      <span className="bg-gray-200 text-gray-700 text-xs px-2 py-1 rounded-full ml-2">
        {count} {count === 1 ? 'order' : 'orders'}
      </span>
    </div>
  );

  // Add function to handle page changes
  const handlePageChange = (pageNumber: number) => {
    setCurrentPage(pageNumber);
  };

  // Calculate pagination values
  const filteredOrders = orders.filter(order => {
    // Filter by batch number if selected (from main header filter)
    if (selectedBatch && order.batch_number !== selectedBatch.value) {
      return false;
    }

    // Filter by status if selected
    if (selectedStatus && order.order_status !== selectedStatus.value) {
      return false;
    }

    // Filter by order date if specified (handles both today and custom date)
    if (orderDate) {
      try {
        const orderDateObj = new Date(order.order_date);
        const filterDateObj = new Date(orderDate);
        
        // Check if dates are valid
        if (isNaN(orderDateObj.getTime()) || isNaN(filterDateObj.getTime())) {
          return false;
        }
        
        // Compare dates (ignoring time)
        const orderDateStr = orderDateObj.toISOString().split('T')[0];
        const filterDateStr = filterDateObj.toISOString().split('T')[0];
        
        if (orderDateStr !== filterDateStr) {
          return false;
        }
      } catch (error) {
        console.error('Error comparing dates:', error);
        return false;
      }
    }

    // Filter by date range (January to December)
    if (dateRangeStart && dateRangeEnd) {
      try {
        const orderDateObj = new Date(order.order_date);
        const startDate = new Date(dateRangeStart);
        const endDate = new Date(dateRangeEnd);
        
        // Set end date to end of day
        endDate.setHours(23, 59, 59, 999);
        
        if (isNaN(orderDateObj.getTime()) || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
          return false;
        }
        
        if (orderDateObj < startDate || orderDateObj > endDate) {
          return false;
        }
      } catch (error) {
        console.error('Error comparing date range:', error);
        return false;
      }
    }

    // Apply general text search to all fields
    if (searchTerm && searchTerm.trim() !== '') {
      const lowerTerm = searchTerm.toLowerCase().trim();
      const customerName = order.customer_name ? order.customer_name.toLowerCase() : '';
      const productName = order.product_name ? order.product_name.toLowerCase() : '';
      const truckPlate = order.truck_plate ? order.truck_plate.toLowerCase() : '';
      const batchNumber = order.batch_number ? order.batch_number.toLowerCase() : '';
      
      return (
        customerName.includes(lowerTerm) ||
        productName.includes(lowerTerm) ||
        truckPlate.includes(lowerTerm) ||
        batchNumber.includes(lowerTerm)
      );
    }

    return true;
  });
  
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredOrders.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);

  if (loading) return <div className="flex justify-center items-center h-64">Loading...</div>;
  if (error) return <div className="text-gray-800 text-center">{error}</div>;

  return (
    <div className="p-2 lg:p-4 space-y-4 lg:space-y-6">
      {/* Header and search input */}
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center space-y-4 lg:space-y-0 mt-4">
        <h1 className="text-xl lg:text-2xl font-bold text-gray-800">
          {(role === 'customer' || role === 'manager') ? 'My Orders' : 'All Orders'}
        </h1>
        <div className="flex flex-col lg:flex-row items-center space-y-2 lg:space-y-0 lg:space-x-4">
          <div className="w-full lg:w-64">
            <Select
              options={batchOptions}
              value={selectedBatch}
              onChange={handleBatchFilterChange}
              formatOptionLabel={formatOptionLabel}
              className="basic-select"
              classNamePrefix="select"
              isClearable={true}
              isSearchable={true}
              placeholder="Search batch numbers..."
              styles={{
                control: (base) => ({
                  ...base,
                  borderColor: '#D1D5DB',
                  '&:hover': {
                    borderColor: '#9CA3AF',
                  },
                }),
                menu: (base) => ({
                  ...base,
                  zIndex: 9999,
                }),
              }}
            />
          </div>
          <input
            type="text"
            placeholder="Search orders..."
            className="px-3 lg:px-4 py-2 border rounded-md focus:outline-none focus:ring focus:border-blue-300 w-full lg:w-auto text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {(role === 'customer' || role === 'manager') && (
            <>
              <button
                onClick={() => setShowModal(true)}
                className="px-3 lg:px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors duration-200 w-full lg:w-auto text-sm flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Place New Order
              </button>
              <button
                onClick={() => setShowImportModal(true)}
                className="px-3 lg:px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors duration-200 w-full lg:w-auto text-sm flex items-center gap-2"
              >
                <Upload className="h-4 w-4" />
                Import Excel
              </button>
            </>
          )}
        </div>
      </div>

      {/* Advanced Filters */}
      <div className="bg-white shadow-md rounded-lg p-4 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Advanced Filters</h3>
            {/* Filter Summary */}
            {(selectedStatus || orderDate || showTodayOnly) && (
              <div className="flex flex-wrap gap-2 mt-2">
                {showTodayOnly && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                    Today's Orders
                  </span>
                )}
                {selectedStatus && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-primary-600 text-white">
                    Status: {selectedStatus.label}
                  </span>
                )}
                {orderDate && !showTodayOnly && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-800 text-white">
                    Date: {orderDate}
                  </span>
                )}
              </div>
            )}
          </div>
          <button
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className="text-gray-600 hover:text-black text-sm font-medium"
          >
            {showAdvancedFilters ? 'Hide Filters' : 'Show Filters'}
          </button>
        </div>

        {showAdvancedFilters && (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {/* Today Filter Button */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Quick Filter
              </label>
              <button
                onClick={() => {
                  const today = new Date().toISOString().split('T')[0];
                  if (showTodayOnly) {
                    setShowTodayOnly(false);
                    setOrderDate('');
                  } else {
                    setShowTodayOnly(true);
                    setOrderDate(today);
                  }
                }}
                className={`w-full px-3 py-2 rounded-md border transition-colors ${
                  showTodayOnly
                    ? 'bg-primary-600 text-white border-black hover:bg-primary-700'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >
                {showTodayOnly ? '✓ Today' : 'Today'}
              </button>
            </div>

            {/* Custom Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Custom Date
              </label>
              <input
                type="date"
                value={orderDate}
                onChange={(e) => {
                  setOrderDate(e.target.value);
                  setShowTodayOnly(false);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
              />
            </div>

            {/* Date Range: Start (January) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                From Date (Jan)
              </label>
              <input
                type="date"
                value={dateRangeStart}
                onChange={(e) => {
                  setDateRangeStart(e.target.value);
                  if (!dateRangeEnd) {
                    // Set default end date to December 31 of current year
                    const currentYear = new Date().getFullYear();
                    setDateRangeEnd(`${currentYear}-12-31`);
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
                placeholder="Start date"
              />
            </div>

            {/* Date Range: End (December) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                To Date (Dec)
              </label>
              <input
                type="date"
                value={dateRangeEnd}
                onChange={(e) => setDateRangeEnd(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
                placeholder="End date"
              />
            </div>

            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <Select
                options={[
                  { value: 'pending', label: 'Pending' },
                  { value: 'active', label: 'Active' },
                  { value: 'processing', label: 'Processing' },
                  { value: 'processed', label: 'Completed' },
                  { value: 'cancelled', label: 'Cancelled' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'rejected', label: 'Rejected' },
                  { value: 'in_progress', label: 'In Progress' }
                ]}
                value={selectedStatus}
                onChange={setSelectedStatus}
                className="basic-select"
                classNamePrefix="select"
                isClearable={true}
                placeholder="Select status..."
                styles={{
                  control: (base) => ({
                    ...base,
                    borderColor: '#D1D5DB',
                    '&:hover': {
                      borderColor: '#9CA3AF',
                    },
                  }),
                  menu: (base) => ({
                    ...base,
                    zIndex: 9999,
                  }),
                }}
              />
            </div>

            {/* Clear Filters Button */}
            <div className="flex items-end">
              <button
                onClick={() => {
                  setOrderDate('');
                  setSelectedStatus(null);
                  setShowTodayOnly(false);
                  setSearchTerm('');
                  setDateRangeStart('');
                  setDateRangeEnd('');
                  setCurrentPage(1);
                }}
                className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors w-full"
              >
                Clear All Filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal for New Order Form */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-600 bg-opacity-50 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl m-4 p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6 sticky top-0 bg-white pt-2 pb-4 z-10">
              <h2 className="text-2xl font-bold text-gray-800">Place New Order</h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {newOrderError && (
              <div className="mb-4 p-4 bg-gray-100 text-gray-800 border rounded-lg">
                {newOrderError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Product
                  </label>
                  <select
                    name="productId"
                    value={formData.productId}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Select a product</option>
                    {products.map((product) => (
                      <option key={product.product_id} value={product.product_id}>
                        {product.product_name} - {Math.floor(product.price)}/L
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Truck volume
                  </label>
                  {trucks.map((truck, index) => (
                    <div key={index} className="bg-gray-50 p-4 rounded-lg space-y-4 mb-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Select Truck
                        </label>
                        <Select
                          options={getTruckOptions()}
                          value={getTruckOptions().find(option => option.value === truck.truck_id?.toString())}
                          onChange={(selected) => {
                            if (selected) {
                              handleSelectTruck(index, selected.value);
                            }
                          }}
                          className="basic-select"
                          classNamePrefix="select"
                          isSearchable={true}
                          placeholder="Search for a truck..."
                          styles={{
                            control: (base) => ({
                              ...base,
                              borderColor: '#D1D5DB',
                              '&:hover': {
                                borderColor: '#9CA3AF',
                              },
                            }),
                            menu: (base) => ({
                              ...base,
                              zIndex: 9999,
                            }),
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Plate Number
                          </label>
                          <input
                            type="text"
                            name="platno"
                            value={truck.platno}
                            onChange={(e) => handleTruckChange(index, e)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Volume (L)
                          </label>
                          <input
                            type="number"
                            name="volume"
                            value={truck.volume}
                            onChange={(e) => handleTruckChange(index, e)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            min="1"
                            step="0.01"
                            required
                          />
                        </div>
                      </div>

                      {/* Driver Information per Truck */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Driver Name
                          </label>
                          <input
                            type="text"
                            name="driver_name"
                            value={truck.driver_name || ''}
                            onChange={(e) => handleTruckChange(index, e)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter driver name"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Driver Mobile Number
                          </label>
                          <input
                            type="tel"
                            name="driver_mobile"
                            value={truck.driver_mobile || ''}
                            onChange={(e) => handleTruckChange(index, e)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter mobile number"
                          />
                        </div>
                      </div>

                      {trucks.length > 1 && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => removeTruck(index)}
                            className="text-gray-600 hover:text-gray-800"
                          >
                            <Trash className="h-5 w-5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={addTruck}
                    className="flex items-center text-blue-600 hover:text-blue-700 mt-2"
                  >
                    <Plus className="h-4 w-4 mr-1" /> Add Another Truck
                  </button>
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                >
                  Place Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-600 bg-opacity-50 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl m-4 p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6 sticky top-0 bg-white pt-2 pb-4 z-10">
              <h2 className="text-2xl font-bold text-gray-800">Edit Order</h2>
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingOrder(null);
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {newOrderError && (
              <div className="mb-4 p-4 bg-gray-100 text-gray-800 border rounded-lg">
                {newOrderError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Batch Number
                  </label>
                  <input
                    type="text"
                    value={editingOrder.batch_number || 'N/A'}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50"
                    disabled
                    readOnly
                  />
                  <p className="mt-1 text-xs text-gray-500">Batch number cannot be changed</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Product
                  </label>
                  <input
                    type="text"
                    value={editingOrder.product_name}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50"
                    disabled
                  />
                  <input
                    type="hidden"
                    name="productId"
                    value={formData.productId}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Truck volume
                  </label>
                  {trucks.map((truck, index) => (
                    <div key={index} className="bg-gray-50 p-4 rounded-lg space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Current Truck
                        </label>
                        <input
                          type="text"
                          value={editingOrder.truck_plate}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 mb-2"
                          disabled
                        />
                        
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Change Truck (Optional)
                        </label>
                        <Select
                          options={getTruckOptions()}
                          value={getTruckOptions().find(option => option.value === truck.truck_id?.toString())}
                          onChange={(selected) => {
                            if (selected) {
                              handleSelectTruck(index, selected.value);
                            }
                          }}
                          className="basic-select"
                          classNamePrefix="select"
                          isSearchable={true}
                          isClearable={true}
                          placeholder="Search to change truck..."
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Plate Number
                          </label>
                          <input
                            type="text"
                            name="platno"
                            value={truck.platno || editingOrder.truck_plate}
                            onChange={(e) => handleTruckChange(index, e)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Volume (L)
                          </label>
                          <input
                            type="number"
                            name="volume"
                            value={truck.volume || editingOrder.truck_volume}
                            onChange={(e) => handleTruckChange(index, e)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            min="1"
                            step="0.01"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingOrder(null);
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Order Modal */}
      {showViewModal && viewingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-600 bg-opacity-50 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl m-4 overflow-hidden">
            <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-800">Order Details</h2>
              <button
                onClick={() => setShowViewModal(false)}
                className="text-gray-500 hover:text-gray-700 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-gray-500 mb-1">Order ID</p>
                    <p className="text-lg font-semibold">{viewingOrder.order_id}</p>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-gray-500 mb-1">Batch Number</p>
                    <p className="text-lg font-semibold">{viewingOrder.batch_number}</p>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-gray-500 mb-1">Customer</p>
                    <p className="text-lg font-semibold">{viewingOrder.customer_name}</p>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-gray-500 mb-1">Product</p>
                    <p className="text-lg font-semibold">{viewingOrder.product_name}</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-gray-500 mb-1">Truck Plate</p>
                    <p className="text-lg font-semibold">{viewingOrder.truck_plate}</p>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-gray-500 mb-1">Order Volume</p>
                    <p className="text-lg font-semibold">{Math.floor(viewingOrder.truck_volume)} L</p>
                  </div>
                  {(viewingOrder.transaction_volume != null && viewingOrder.transaction_volume > 0) && (
                    <>
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <p className="text-sm font-medium text-gray-500 mb-1">Volume Delivered (from PTS)</p>
                        <p className="text-lg font-semibold text-green-700">{Number(viewingOrder.transaction_volume).toFixed(2)} L</p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <p className="text-sm font-medium text-gray-500 mb-1">Volume Remaining</p>
                        <p className="text-lg font-semibold">
                          {(viewingOrder.order_status === 'completed' || viewingOrder.order_status === 'processed')
                            ? '0.00 L'
                            : `${Math.max(0, viewingOrder.truck_volume - (viewingOrder.transaction_volume || 0)).toFixed(2)} L`}
                          {(viewingOrder.order_status !== 'completed' && viewingOrder.order_status !== 'processed') &&
                           (viewingOrder.transaction_volume || 0) < viewingOrder.truck_volume && (
                            <span className="block text-xs font-normal text-amber-700 mt-1">Order stays active until full volume received</span>
                          )}
                        </p>
                      </div>
                    </>
                  )}
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-gray-500 mb-1">Status</p>
                    <div className="mt-1">
                      {typeof viewingOrder.order_status === 'string' ? (
                        <span className={`inline-flex px-3 py-1 text-sm font-medium rounded-full ${
                          viewingOrder.status === 'completed' ? 'bg-green-100 text-green-800' :
                          viewingOrder.status === 'rejected' ? 'bg-gray-100 text-gray-800' :
                          viewingOrder.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                          viewingOrder.status === 'active' ? 'bg-blue-100 text-blue-800' :
                          viewingOrder.status === 'processing' ? 'bg-purple-100 text-purple-800' :
                          viewingOrder.status === 'processed' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {viewingOrder.order_status === 'active' ? 'Active' : 
                           viewingOrder.order_status === 'processing' ? 'Processing' :
                           viewingOrder.order_status === 'processed' ? 'Completed' :
                           viewingOrder.order_status === 'completed' ? 'Completed' :
                           viewingOrder.order_status}
                        </span>
                      ) : (
                        viewingOrder.order_status
                      )}
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-gray-500 mb-1">Order Date</p>
                    <p className="text-lg font-semibold">
                      {new Date(viewingOrder.order_date).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                  {viewingOrder.order_status === 'pending' && (
                    <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg">
                      <p className="text-sm font-medium text-amber-800">OTP validity</p>
                      <p className="text-sm text-amber-700 mt-0.5">OTP is valid for 7 days from order creation.</p>
                    </div>
                  )}
                </div>
              </div>
              
              {viewingOrder.rejection_reason && (
                <div className="mt-6 bg-gray-50 border border-gray-200 p-4 rounded-lg">
                  <p className="text-sm font-medium text-gray-800 mb-1">Rejection Reason</p>
                  <p className="text-gray-700">{viewingOrder.rejection_reason}</p>
                </div>
              )}
              
              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => setShowViewModal(false)}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Order Modal */}
      {showCancelModal && cancellingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-600 bg-opacity-50 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md m-4 p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Cancel Order</h2>
              <button
                onClick={() => setShowCancelModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4">
              <p className="text-gray-600 mb-2">
                Are you sure you want to cancel this order?
              </p>
              <div className="bg-gray-50 p-3 rounded-lg">
                <p><strong>Order ID:</strong> {cancellingOrder.order_id}</p>
                <p><strong>Batch:</strong> {cancellingOrder.batch_number}</p>
                <p><strong>Product:</strong> {cancellingOrder.product_name}</p>
                <p><strong>Current Status:</strong>
                  <span className={`ml-2 inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                    cancellingOrder.order_status === 'pending' ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    {cancellingOrder.order_status}
                  </span>
                </p>
              </div>
            </div>

            {cancelError && (
              <div className="mb-4 p-3 bg-red-100 text-red-700 border border-red-200 rounded-lg">
                {cancelError}
              </div>
            )}

            <form onSubmit={handleCancelOrder} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reason for cancellation (optional)
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500"
                  rows={3}
                  placeholder="Please provide a reason for cancelling this order..."
                />
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                >
                  Cancel Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Order Modal */}
      {/* Excel Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md m-4 p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-green-600" />
                Import Orders from Excel
              </h2>
              <button
                onClick={() => {
                  setShowImportModal(false);
                  setImportFile(null);
                  setImportError('');
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-600 mb-3">
                  Upload an Excel file (.xlsx or .xls) with the following columns:
                </p>
                <ul className="text-sm text-gray-700 list-disc list-inside mb-4 space-y-1">
                  <li><strong>Product ID:</strong> The product ID (number)</li>
                  <li><strong>Plate Number:</strong> Truck plate number (text)</li>
                  <li><strong>Volume (Liters):</strong> Volume in liters (number)</li>
                </ul>
              </div>

              <div>
                <button
                  onClick={downloadSampleTemplate}
                  className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 mb-3"
                >
                  <Download className="h-4 w-4" />
                  Download Sample Template
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Excel File
                </label>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileSelect}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                />
                {importFile && (
                  <p className="mt-2 text-sm text-green-600 flex items-center gap-1">
                    <FileSpreadsheet className="h-4 w-4" />
                    {importFile.name}
                  </p>
                )}
              </div>

              {importError && (
                <div className="p-3 bg-red-100 text-red-700 rounded-md text-sm">
                  {importError}
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleExcelImport}
                  disabled={!importFile || importLoading}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  {importLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Import Orders
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowImportModal(false);
                    setImportFile(null);
                    setImportError('');
                  }}
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDeleteModal && deletingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-600 bg-opacity-50 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md m-4 p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Delete Order</h2>
              <button
                onClick={() => setShowDeleteModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4">
              <p className="text-gray-600 mb-2">
                Are you sure you want to permanently delete this order? This action cannot be undone.
              </p>
              <div className="bg-gray-50 p-3 rounded-lg">
                <p><strong>Order ID:</strong> {deletingOrder.order_id}</p>
                <p><strong>Batch:</strong> {deletingOrder.batch_number}</p>
                <p><strong>Product:</strong> {deletingOrder.product_name}</p>
                <p><strong>Current Status:</strong>
                  <span className={`ml-2 inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                    deletingOrder.order_status === 'pending' ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    {deletingOrder.order_status}
                  </span>
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="mb-4 p-3 bg-red-100 text-red-700 border border-red-200 rounded-lg">
                {deleteError}
              </div>
            )}

            <div className="flex justify-end space-x-3 mt-6">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteOrder}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
              >
                Delete Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow p-4 border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Total Orders</p>
              <p className="text-2xl font-bold text-gray-900">{filteredOrders.length}</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-full">
              <CheckCircle className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-yellow-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Pending</p>
              <p className="text-2xl font-bold text-yellow-600">
                {filteredOrders.filter(o => o.order_status === 'pending').length}
              </p>
            </div>
            <div className="p-3 bg-yellow-100 rounded-full">
              <Clock className="h-6 w-6 text-yellow-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Active/Processing</p>
              <p className="text-2xl font-bold text-blue-600">
                {filteredOrders.filter(o => o.order_status === 'active' || o.order_status === 'processing').length}
              </p>
            </div>
            <div className="p-3 bg-blue-100 rounded-full">
              <Loader2 className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Completed</p>
              <p className="text-2xl font-bold text-green-600">
                {filteredOrders.filter(o => o.order_status === 'completed' || o.order_status === 'processed').length}
              </p>
            </div>
            <div className="p-3 bg-green-100 rounded-full">
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Results Summary */}
      <div className="bg-white shadow-md rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Showing <span className="font-semibold text-gray-900">{filteredOrders.length}</span> orders
            {filteredOrders.length !== orders.length && (
              <span> (filtered from {orders.length} total)</span>
            )}
          </div>
          {filteredOrders.length > itemsPerPage && (
            <div className="text-sm text-gray-600">
              Page {currentPage} of {totalPages}
            </div>
          )}
        </div>
      </div>

      {/* Order List - expanded card, 10 columns */}
      <div className="bg-white shadow-md rounded-lg overflow-x-auto w-full max-w-[1600px] mx-auto">
        <table className="min-w-full divide-y divide-gray-200 table-fixed lg:table-auto">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">ID</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">Batch</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell min-w-[120px]">Customer</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell min-w-[130px]">Order Date</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[90px]">Plate #</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[70px]">Volume</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">Product</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[90px]">Amount</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">
                <div className="flex items-center gap-1">
                  Status
                  <Tooltip content="Order status: Active (ready to send to pump), Processing (sent to pump), Completed (fully delivered)" />
                </div>
              </th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-14">View</th>
              {(role === 'customer' || role === 'manager') && (
                <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              )}
                 {role === 'super_admin' && (
                   <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cancel</th>
                 )}
                 {(role === 'attendance') && (
             <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Edit</th>
             )}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {currentItems.map((order, index) => (
              <tr key={order.order_id}>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{order.order_id}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{order.batch_number}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900 hidden sm:table-cell">{order.customer_name}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900 hidden md:table-cell">
                  {new Date(order.order_date).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric'
                  }).replace(/\//g, '-')}
                </td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{order.truck_plate}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">
                  {Math.floor(order.truck_volume)} L
                  {order.order_status !== 'completed' && order.order_status !== 'processed' &&
                   order.transaction_volume != null && order.transaction_volume > 0 && order.transaction_volume < order.truck_volume && (
                    <span className="block text-xs text-amber-600" title="Volume remaining – order stays active until full">
                      {Math.max(0, order.truck_volume - order.transaction_volume).toFixed(1)} L left
                    </span>
                  )}
                </td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{order.product_name || '—'}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">
                  {order.expected_total != null ? `TZS ${Number(order.expected_total).toLocaleString()}` : '—'}
                </td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap">
                  <StatusBadge status={order.order_status} size="sm" />
                </td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap">
                  <button 
                    onClick={() => handleViewOrder(order)} 
                    className="text-gray-800 hover:text-gray-900 bg-gray-200 hover:bg-gray-300 p-1 lg:p-2 rounded-md"
                  >
                    <Eye className="h-4 w-4 lg:h-5 lg:w-5" />
                  </button>
                </td>
                {/* Action buttons for customers and managers */}
                {(role === 'customer' || role === 'manager') && (
                  <td className="px-2 lg:px-6 py-4 whitespace-nowrap">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleEditClick(order)}
                        className="text-yellow-600 hover:text-yellow-700 bg-yellow-100 hover:bg-yellow-200 p-1 lg:p-2 rounded-md"
                        disabled={order.order_status === 'completed' || order.order_status === 'cancelled'}
                        title="Edit Order"
                      >
                        <Pencil className="h-4 w-4 lg:h-5 lg:w-5" />
                      </button>
                      {order.order_status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleCancelOrderClick(order)}
                            className="text-orange-600 hover:text-orange-700 bg-orange-100 hover:bg-orange-200 p-1 lg:p-2 rounded-md"
                            title="Cancel Order"
                          >
                            <X className="h-4 w-4 lg:h-5 lg:w-5" />
                          </button>
                          <button
                            onClick={() => handleDeleteOrderClick(order)}
                            className="text-red-600 hover:text-red-700 bg-red-100 hover:bg-red-200 p-1 lg:p-2 rounded-md"
                            title="Delete Order"
                          >
                            <Trash className="h-4 w-4 lg:h-5 lg:w-5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                )}
                {(role === 'super_admin') && (
                  <td className="px-2 lg:px-6 py-4 whitespace-nowrap">
                    {order.order_status === 'pending' && (
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleCancelOrderClick(order)}
                          className="text-orange-600 hover:text-orange-700 bg-orange-100 hover:bg-orange-200 p-1 lg:p-2 rounded-md transition-colors"
                          title="Cancel Order"
                        >
                          <X className="h-4 w-4 lg:h-5 lg:w-5" />
                        </button>
                        <button
                          onClick={() => handleDeleteOrderClick(order)}
                          className="text-red-600 hover:text-red-700 bg-red-100 hover:bg-red-200 p-1 lg:p-2 rounded-md transition-colors"
                          title="Delete Order"
                        >
                          <Trash className="h-4 w-4 lg:h-5 lg:w-5" />
                        </button>
                      </div>
                    )}
                    {order.order_status !== 'pending' && (
                      <span className={`text-xs font-medium ${
                        order.order_status === 'active' ? 'text-blue-600' :
                        order.order_status === 'processing' ? 'text-purple-600' :
                        order.order_status === 'processed' ? 'text-green-600' :
                        order.order_status === 'completed' ? 'text-green-600' :
                        'text-gray-500'
                      }`}>
                        {order.order_status === 'active' ? 'Active' : 
                         order.order_status === 'processing' ? 'Processing' :
                         order.order_status === 'processed' ? 'Completed' :
                         order.order_status === 'completed' ? 'Completed' :
                         order.order_status}
                      </span>
                    )}
                  </td>
                )}
                {role === 'attendance' && (
                  <td className="px-2 lg:px-6 py-4 whitespace-nowrap">
                    {/* Action buttons as before */}
                  </td>
                )}
              </tr>
            ))}
            {filteredOrders.length === 0 && (
              <tr>
                <td colSpan={9} className="px-6 py-4 text-center text-gray-500">
                  No orders match the search criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {filteredOrders.length > 0 && (
        <div className="flex justify-between items-center mt-4">
          <div className="text-sm text-gray-700">
            Showing <span className="font-medium">{indexOfFirstItem + 1}</span> to{" "}
            <span className="font-medium">
              {Math.min(indexOfLastItem, filteredOrders.length)}
            </span>{" "}
            of <span className="font-medium">{filteredOrders.length}</span> results
          </div>
          <div className="flex space-x-2">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className={`px-3 py-1 rounded ${
                currentPage === 1
                  ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              }`}
            >
              Previous
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => handlePageChange(page)}
                className={`px-3 py-1 rounded ${
                  currentPage === page
                    ? "bg-primary-600 text-white"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className={`px-3 py-1 rounded ${
                currentPage === totalPages
                  ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              }`}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderList;
