import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import axios, { AxiosError } from 'axios';
import { Plus, Truck, Edit2, Trash2, X, Save, CheckCircle, XCircle, History, ChevronDown, ChevronUp, Search, User } from 'lucide-react';
import { RootState } from '../../store/store';

interface Truck {
  truck_id: number;
  plate_number: string;
  status: string;
  description: string;
  platno: string;
  odometer?: number;
  driver_id?: number;
  driver_name?: string;
  driver_phone?: string;
}

interface OdometerHistoryItem {
  history_id: number;
  reading: number;
  previous_reading: number;
  recorded_at: string;
  notes?: string;
  batch_number?: string;
}

interface Driver {
  driver_id: number;
  driver_name: string;
  driver_phone: string;
  customer_id: number;
  created_at: string;
  updated_at: string;
}

const TruckManagement = () => {
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingTruck, setEditingTruck] = useState<Truck | null>(null);
  const token = useSelector((state: RootState) => state.auth.token);
  const data = useSelector((state: RootState) => state.auth);
  console.log('the comming data is', data);
  const customer_id = data?.data?.id || data?.data?.customer_id;
  console.log('the customer_id is', customer_id);

  const [formData, setFormData] = useState({
    plate_number: '',
    description: '',
    driver_id: ''
    // odometer removed - should be added when creating order, not when creating truck
  });
  
  const [odometerInput, setOdometerInput] = useState<{ [key: number]: string }>({});
  const [odometerHistory, setOdometerHistory] = useState<{ [key: number]: OdometerHistoryItem[] }>({});
  const [expandedTrucks, setExpandedTrucks] = useState<{ [key: number]: boolean }>({});
  const [loadingHistory, setLoadingHistory] = useState<{ [key: number]: boolean }>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  
  // Driver management state
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [showDriverModal, setShowDriverModal] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [driverFormData, setDriverFormData] = useState({
    driver_name: '',
    driver_phone: ''
  });
  const [driverSearchQuery, setDriverSearchQuery] = useState('');

  useEffect(() => {
    fetchTrucks();
    fetchDrivers();
  }, []);

  const fetchTrucks = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/trucks`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTrucks(response.data);
    } catch (err) {
      setError('Failed to fetch trucks');
      console.error('Error fetching trucks:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: name === 'plate_number' ? value.toUpperCase() : value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setFormError(''); // Clear any previous form errors
      if (!formData.plate_number.trim()) {
        setFormError('Plate number is required');
        return;
      }

      // Prepare payload with driver_id (required)
      if (!formData.driver_id || formData.driver_id === '') {
        setFormError('Driver assignment is required');
        return;
      }
      
      const payload = {
        plate_number: formData.plate_number,
        description: formData.description,
        driver_id: formData.driver_id
      };

      if (editingTruck) {
        await axios.patch(`${import.meta.env.VITE_ROUTE_API_URL}/trucks/${editingTruck.truck_id}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } else {
        await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/trucks`,
          { ...payload, customer_id },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
      setShowModal(false);
      setEditingTruck(null);
      setFormData({ plate_number: '', description: '', driver_id: '' });
      setFormError('');
      fetchTrucks();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setFormError(err.response?.data?.message || 'Failed to save truck');
      } else {
        setFormError('Failed to save truck');
      }
      console.error('Error saving truck:', err);
    }
  };

  const handleEdit = (truck: Truck) => {
    setEditingTruck(truck);
    const driverId = truck.driver_id?.toString() || '';
    setFormData({
      plate_number: truck.platno.toUpperCase(),
      description: '',
      driver_id: driverId
    });
    setFormError('');
    setShowModal(true);
  };
  
  const fetchOdometerHistory = async (truckId: number) => {
    if (odometerHistory[truckId]) {
      // History already loaded, just toggle display
      setExpandedTrucks({ ...expandedTrucks, [truckId]: !expandedTrucks[truckId] });
      return;
    }

    try {
      setLoadingHistory({ ...loadingHistory, [truckId]: true });
      // Ensure truckId is a number and construct URL properly
      const apiUrl = import.meta.env.VITE_ROUTE_API_URL || 'http://localhost:5000/api';
      const truckIdNum = Number(truckId);
      if (isNaN(truckIdNum)) {
        throw new Error(`Invalid truck ID: ${truckId}`);
      }
      const url = `${apiUrl}/trucks/${truckIdNum}/odometer-history`;
      console.log('Fetching odometer history from:', url);
      const response = await axios.get(
        url,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      // The endpoint returns { truck: {...}, history: [...] } with combined transaction and odometer data
      setOdometerHistory({ ...odometerHistory, [truckId]: response.data.history || [] });
      setExpandedTrucks({ ...expandedTrucks, [truckId]: true });
    } catch (err) {
      setError('Failed to fetch odometer history');
      console.error('Error fetching odometer history:', err);
      if (axios.isAxiosError(err)) {
        console.error('API URL:', err.config?.url);
        console.error('Response status:', err.response?.status);
        console.error('Response data:', err.response?.data);
      }
    } finally {
      setLoadingHistory({ ...loadingHistory, [truckId]: false });
    }
  };

  const toggleHistory = (truckId: number) => {
    // Ensure truckId is a valid number
    const id = Number(truckId);
    if (isNaN(id) || id <= 0) {
      console.error('Invalid truck ID:', truckId);
      setError(`Invalid truck ID: ${truckId}`);
      return;
    }
    
    if (expandedTrucks[id]) {
      setExpandedTrucks({ ...expandedTrucks, [id]: false });
    } else {
      fetchOdometerHistory(id);
    }
  };

  const handleDelete = async (truckId: number) => {
    if (!window.confirm('Are you sure you want to delete this truck?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_ROUTE_API_URL}/trucks/${truckId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchTrucks();
    } catch (err) {
      setError('Failed to delete truck');
    }
  };

  const handleStatusToggle = async (truck: Truck) => {
    try {
      const newStatus = truck.status === 'active' ? 'inactive' : 'active';
      await axios.patch(`${import.meta.env.VITE_ROUTE_API_URL}/trucks/${truck.truck_id}/status`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchTrucks();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      setError('Failed to update truck status');
    }
  };

  const openModal = () => {
    setEditingTruck(null);
    setFormData({ plate_number: '', description: '', driver_id: '' });
    setFormError('');
    setShowModal(true);
  };

  // Driver management functions
  const fetchDrivers = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/drivers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDrivers(response.data);
    } catch (err) {
      console.error('Error fetching drivers:', err);
    }
  };

  const handleDriverInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setDriverFormData({
      ...driverFormData,
      [name]: value,
    });
  };

  const handleDriverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      if (!driverFormData.driver_name.trim() || !driverFormData.driver_phone.trim()) {
        setError('Driver name and phone are required');
        return;
      }

      if (editingDriver) {
        await axios.patch(`${import.meta.env.VITE_ROUTE_API_URL}/drivers/${editingDriver.driver_id}`,
          driverFormData,
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } else {
        await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/drivers`,
          driverFormData,
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
      setShowDriverModal(false);
      setEditingDriver(null);
      setDriverFormData({ driver_name: '', driver_phone: '' });
      fetchDrivers();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || 'Failed to save driver');
      } else {
        setError('Failed to save driver');
      }
      console.error('Error saving driver:', err);
    }
  };

  const handleDriverEdit = (driver: Driver) => {
    setEditingDriver(driver);
    setDriverFormData({
      driver_name: driver.driver_name,
      driver_phone: driver.driver_phone
    });
    setShowDriverModal(true);
  };

  const handleDriverDelete = async (driverId: number) => {
    if (!window.confirm('Are you sure you want to delete this driver?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_ROUTE_API_URL}/drivers/${driverId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchDrivers();
    } catch (err) {
      setError('Failed to delete driver');
    }
  };

  const openDriverModal = () => {
    setEditingDriver(null);
    setDriverFormData({ driver_name: '', driver_phone: '' });
    setShowDriverModal(true);
  };

  // Filter drivers based on search query
  const filteredDrivers = drivers.filter((driver) => {
    if (!driverSearchQuery.trim()) return true;
    const searchLower = driverSearchQuery.toLowerCase().trim();
    return driver.driver_name.toLowerCase().includes(searchLower) ||
           driver.driver_phone.includes(driverSearchQuery.trim());
  });

  // Filter trucks based on search query
  const filteredTrucks = trucks.filter((truck) => {
    if (!searchQuery.trim()) return true;
    const searchLower = searchQuery.toLowerCase().trim();
    return truck.platno.toLowerCase().includes(searchLower);
  });

  // Calculate pagination
  const totalPages = Math.ceil(filteredTrucks.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedTrucks = filteredTrucks.slice(startIndex, endIndex);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  if (loading)
    return (
      <div className="flex justify-center items-center h-64">Loading...</div>
    );
  if (error)
    return <div className="text-red-500 text-center">{error}</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6 mt-4">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center">
          <Truck className="h-6 w-6 mr-2 text-blue-600" />
          Truck Management
        </h1>
        <button
          onClick={openModal}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
        >
          <Plus className="h-5 w-5 mr-2" />
          Add New Truck
        </button>
      </div>

      {/* Search Bar */}
      <div className="mb-4">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Search by plate number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
          />
        </div>
        {searchQuery && (
          <p className="mt-2 text-sm text-gray-600">
            Found {filteredTrucks.length} truck{filteredTrucks.length !== 1 ? 's' : ''} matching "{searchQuery}"
          </p>
        )}
      </div>

      <div className="bg-white shadow-lg rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Plate Number
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Current Odometer
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Assigned Driver
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {paginatedTrucks.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                  {searchQuery ? `No trucks found matching "${searchQuery}"` : 'No trucks found'}
                </td>
              </tr>
            ) : (
              paginatedTrucks.map((truck) => (
              <React.Fragment key={truck.truck_id}>
                <tr className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {truck.platno.toUpperCase()}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-gray-600">
                        {truck.odometer ? `${truck.odometer.toLocaleString()} km` : 'Not set'}
                      </span>
                      <button
                        onClick={() => toggleHistory(truck.truck_id)}
                        className="flex items-center space-x-1 text-blue-600 hover:text-blue-800 text-sm"
                        title="View odometer history"
                      >
                        <History className="h-4 w-4" />
                        <span>History</span>
                        {expandedTrucks[truck.truck_id] ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {truck.driver_name ? (
                        <div>
                          <div className="font-medium">{truck.driver_name}</div>
                          <div className="text-gray-500 text-xs">{truck.driver_phone}</div>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic">No driver assigned</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-3">
                      <button
                        onClick={() => handleEdit(truck)}
                        className="text-black hover:text-gray-700"
                      >
                        <Edit2 className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => handleDelete(truck.truck_id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </td>
                </tr>
                {expandedTrucks[truck.truck_id] && (
                  <tr>
                    <td colSpan={3} className="px-6 py-4 bg-gray-50">
                    {loadingHistory[truck.truck_id] ? (
                      <div className="text-center py-4">Loading history...</div>
                    ) : odometerHistory[truck.truck_id] && odometerHistory[truck.truck_id].length > 0 ? (
                      <div className="mt-2">
                        <h4 className="text-sm font-semibold text-gray-700 mb-3">Odometer & Transaction History</h4>
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-100">
                              <tr>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase">Date</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase">Odometer (km)</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase">Volume (L)</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase">Amount</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase">Batch Number</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase">Type</th>
                              </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                              {odometerHistory[truck.truck_id].map((item: any, idx: number) => (
                                <tr key={item.id || idx} className="hover:bg-gray-50">
                                  <td className="px-4 py-2 text-sm text-gray-900">
                                    {item.date ? new Date(item.date).toLocaleDateString('en-US', {
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    }) : 'N/A'}
                                  </td>
                                  <td className="px-4 py-2 text-sm text-gray-600 font-semibold">
                                    {item.odometer_reading ? parseFloat(item.odometer_reading.toString()).toLocaleString('en-US', {
                                      minimumFractionDigits: 0,
                                      maximumFractionDigits: 0
                                    }) + ' km' : 'N/A'}
                                  </td>
                                  <td className="px-4 py-2 text-sm text-gray-700">
                                    {item.volume ? parseFloat(item.volume.toString()).toLocaleString('en-US', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2
                                    }) + ' L' : '-'}
                                  </td>
                                  <td className="px-4 py-2 text-sm text-gray-700 font-medium">
                                    {item.amount ? parseFloat(item.amount.toString()).toLocaleString('en-US', {
                                      minimumFractionDigits: 0,
                                      maximumFractionDigits: 0
                                    }) : '-'}
                                  </td>
                                  <td className="px-4 py-2 text-sm text-gray-600">
                                    {item.transaction_batch || item.odometer_batch || item.order_batch_number || '-'}
                                  </td>
                                  <td className="px-4 py-2 text-sm">
                                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                                      item.record_type === 'transaction' 
                                        ? 'bg-blue-100 text-blue-800' 
                                        : 'bg-gray-100 text-gray-800'
                                    }`}>
                                      {item.record_type === 'transaction' ? 'Transaction' : 'Odometer'}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-4 text-gray-500 text-sm">No history available</div>
                    )}
                  </td>
                </tr>
                )}
              </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6 rounded-b-lg">
          <div className="flex-1 flex justify-between sm:hidden">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className={`relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md ${
                currentPage === 1
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              Previous
            </button>
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className={`ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md ${
                currentPage === totalPages
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              Next
            </button>
          </div>
          <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-gray-700">
                Showing <span className="font-medium">{startIndex + 1}</span> to{' '}
                <span className="font-medium">{Math.min(endIndex, filteredTrucks.length)}</span> of{' '}
                <span className="font-medium">{filteredTrucks.length}</span> results
              </p>
            </div>
            <div>
              <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className={`relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium ${
                    currentPage === 1
                      ? 'text-gray-400 cursor-not-allowed bg-gray-50'
                      : 'text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  Previous
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                  // Show first page, last page, current page, and pages around current
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                          page === currentPage
                            ? 'z-10 bg-primary-50 border-primary-500 text-primary-600'
                            : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  } else if (page === currentPage - 2 || page === currentPage + 2) {
                    return <span key={page} className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">...</span>;
                  }
                  return null;
                })}
                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className={`relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium ${
                    currentPage === totalPages
                      ? 'text-gray-400 cursor-not-allowed bg-gray-50'
                      : 'text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  Next
                </button>
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* Modal for Add/Edit Truck */}
      {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md relative">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-medium text-gray-900">
                {editingTruck ? 'Edit Truck' : 'Add New Truck'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-500"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {formError && (
                <div className="mb-4 p-2 bg-red-100 border border-red-400 text-red-700 rounded">
                  {formError}
                </div>
              )}

              <div className="space-y-4 overflow-visible">
                <div>
                  <label
                    htmlFor="plate_number"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Plate Number
                  </label>
                  <input
                    type="text"
                    name="plate_number"
                    id="plate_number"
                    value={formData.plate_number}
                    onChange={handleInputChange}
                    placeholder=""
                    className="mt-1 block w-full rounded-md border-2 border-gray-300 px-3 py-2 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500 sm:text-base shadow-sm uppercase"
                    required
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Plate number will be automatically converted to uppercase
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="driver_id"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Assign Driver <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="driver_id"
                    id="driver_id"
                    value={formData.driver_id}
                    onChange={(e) => {
                      setFormData({ ...formData, driver_id: e.target.value });
                      setFormError('');
                    }}
                    className="mt-1 block w-full rounded-md border-2 border-gray-300 px-3 py-2 text-gray-900 focus:border-blue-500 focus:ring-blue-500 sm:text-base shadow-sm"
                    required
                  >
                    <option value="">-- Select a driver --</option>
                    {drivers.map((driver) => (
                      <option key={driver.driver_id} value={driver.driver_id.toString()}>
                        {driver.driver_name} - {driver.driver_phone}
                      </option>
                    ))}
                  </select>
                  {drivers.length === 0 && (
                    <p className="mt-1 text-xs text-orange-600">
                      No drivers available. Please add a driver first in the Driver Management section below.
                    </p>
                  )}
                  {!formData.driver_id && drivers.length > 0 && (
                    <p className="mt-1 text-xs text-red-500">
                      Please select a driver
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-6 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-red-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {editingTruck ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Driver Management Section */}
      <div className="mt-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <User className="h-5 w-5 mr-2 text-blue-600" />
            Driver Management
          </h2>
          <button
            onClick={openDriverModal}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
          >
            <Plus className="h-5 w-5 mr-2" />
            Add New Driver
          </button>
        </div>

        {/* Driver Search Bar */}
        <div className="mb-4">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="Search drivers by name or phone..."
              value={driverSearchQuery}
              onChange={(e) => setDriverSearchQuery(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
            />
          </div>
        </div>

        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Driver Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Phone Number
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredDrivers.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-6 py-8 text-center text-gray-500">
                    {driverSearchQuery ? `No drivers found matching "${driverSearchQuery}"` : 'No drivers found. Add your first driver!'}
                  </td>
                </tr>
              ) : (
                filteredDrivers.map((driver) => (
                  <tr key={driver.driver_id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {driver.driver_name}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-600">
                        {driver.driver_phone}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-3">
                        <button
                          onClick={() => handleDriverEdit(driver)}
                          className="text-blue-600 hover:text-blue-800"
                        >
                          <Edit2 className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() => handleDriverDelete(driver.driver_id)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Driver Modal */}
      {showDriverModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">
                {editingDriver ? 'Edit Driver' : 'Add New Driver'}
              </h3>
              <button
                onClick={() => {
                  setShowDriverModal(false);
                  setEditingDriver(null);
                  setDriverFormData({ driver_name: '', driver_phone: '' });
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleDriverSubmit}>
              <div className="space-y-4">
                <div>
                  <label htmlFor="driver_name" className="block text-sm font-medium text-gray-700">
                    Driver Name
                  </label>
                  <input
                    type="text"
                    name="driver_name"
                    id="driver_name"
                    value={driverFormData.driver_name}
                    onChange={handleDriverInputChange}
                    placeholder="Enter driver name"
                    className="mt-1 block w-full rounded-md border-2 border-gray-300 px-3 py-2 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500 sm:text-base shadow-sm"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="driver_phone" className="block text-sm font-medium text-gray-700">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    name="driver_phone"
                    id="driver_phone"
                    value={driverFormData.driver_phone}
                    onChange={handleDriverInputChange}
                    placeholder="Enter phone number"
                    className="mt-1 block w-full rounded-md border-2 border-gray-300 px-3 py-2 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500 sm:text-base shadow-sm"
                    required
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowDriverModal(false);
                    setEditingDriver(null);
                    setDriverFormData({ driver_name: '', driver_phone: '' });
                  }}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {editingDriver ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TruckManagement;
