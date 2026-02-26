import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Save, Plus, Trash } from 'lucide-react';
import { useSelector } from 'react-redux';
import Select from 'react-select';

interface Product {
  product_id: number;
  product_name: string;
  price: number;
}

interface Truck {
  truck_id?: number;
  platno: string;
  volume?: string;
  driver_name?: string;
  driver_phone?: string;
}

interface RootState {
  auth: {
    data: any;
    token: string;
  };
}

const NewOrder = () => {
  const navigate = useNavigate();
  const token = useSelector((state: RootState) => state.auth.token);
  const user = useSelector((state: RootState) => state.auth);
  const [products, setProducts] = useState<Product[]>([]);
  const [allTrucks, setAllTrucks] = useState<Truck[]>([]);
  const [trucks, setTrucks] = useState<{ truck_id?: number; platno: string; volume: string; driver_name?: string; driver_mobile?: string }[]>([
    { platno: '', volume: '', driver_name: '', driver_mobile: '' }
  ]);
  const [formData, setFormData] = useState({
    productId: ''
  });
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const productsRes = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/products`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        setProducts(productsRes.data);
      } catch (err) {
        setError('Failed to fetch products');
      }
    };
    fetchProducts();
  }, [token]);

  // Fetch all trucks for selection/search
  useEffect(() => {
    const fetchTrucks = async () => {
      try {
        const trucksRes = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/trucks`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        setAllTrucks(trucksRes.data);
      } catch (err) {
        console.error('Failed to fetch trucks');
      }
    };
    fetchTrucks();
  }, [token]);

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

  // Add function to convert trucks to select options
  const getTruckOptions = () => {
    return allTrucks.map(truck => ({
      value: truck.truck_id?.toString() || '',
      label: `${truck.platno}${truck.driver_name ? ` - ${truck.driver_name}` : ''}`
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const trucksData = trucks.map(truck => ({
        platno: truck.platno,
        volume: parseFloat(truck.volume),
        driver_name: truck.driver_name || null,
        driver_phone: truck.driver_mobile || null
      }));

      await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/orders`, {
        product_id: parseInt(formData.productId),
        trucks: trucksData,
        customer_id: user?.data?.id
      }, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      setSuccessMessage('Order created successfully. OTP sent to driver — valid for 7 days.');
      setTimeout(() => navigate('/dashboard/orders'), 2500);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create order');
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div className="mb-6">
        <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">Place New Order</h1>
        <p className="text-gray-600 mt-1">Create a new fuel order for your trucks</p>
      </div>

      <div className="bg-white shadow-lg rounded-xl p-6 lg:p-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-400 text-red-700 rounded-lg">
            <p className="font-medium">{error}</p>
          </div>
        )}
        {successMessage && (
          <div className="mb-6 p-4 bg-green-50 border-l-4 border-green-500 text-green-800 rounded-lg">
            <p className="font-medium">{successMessage}</p>
            <p className="text-sm mt-1 text-green-700">Redirecting to orders...</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Product Selection */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Product <span className="text-red-500">*</span>
            </label>
            <select
              name="productId"
              value={formData.productId}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all text-gray-900 bg-white"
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

          {/* Trucks Section */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-4">
              Truck Information
            </label>
            {trucks.map((truck, index) => (
              <div key={index} className="bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 p-5 rounded-xl space-y-4 mb-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-gray-700">
                    Truck {index + 1}
                  </h4>
                  {trucks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTruck(index)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-lg transition-colors"
                      title="Remove truck"
                    >
                      <Trash className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Searchable Truck Select */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Search & Select Truck <span className="text-red-500">*</span>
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
                    placeholder="Type to search for a truck..."
                    noOptionsMessage={() => "No trucks found"}
                    styles={{
                      control: (base, state) => ({
                        ...base,
                        borderColor: state.isFocused ? '#EA580C' : '#D1D5DB',
                        borderWidth: '2px',
                        borderRadius: '0.5rem',
                        padding: '2px',
                        minHeight: '44px',
                        boxShadow: state.isFocused ? '0 0 0 3px rgba(234, 88, 12, 0.1)' : 'none',
                        '&:hover': {
                          borderColor: '#EA580C',
                        },
                      }),
                      menu: (base) => ({
                        ...base,
                        zIndex: 9999,
                        borderRadius: '0.5rem',
                        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                      }),
                      option: (base, state) => ({
                        ...base,
                        backgroundColor: state.isSelected 
                          ? '#EA580C' 
                          : state.isFocused 
                          ? '#FFF7ED' 
                          : 'white',
                        color: state.isSelected ? 'white' : '#374151',
                        padding: '10px 12px',
                        '&:active': {
                          backgroundColor: '#EA580C',
                          color: 'white',
                        },
                      }),
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Plate Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="platno"
                      value={truck.platno}
                      onChange={(e) => handleTruckChange(index, e)}
                      className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all text-gray-900"
                      placeholder="Enter plate number"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Volume (Liters) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="volume"
                      value={truck.volume}
                      onChange={(e) => handleTruckChange(index, e)}
                      className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all text-gray-900"
                      min="1"
                      step="0.01"
                      placeholder="Enter volume"
                      required
                    />
                  </div>
                </div>

                {/* Driver Information per Truck */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Driver Name
                    </label>
                    <input
                      type="text"
                      name="driver_name"
                      value={truck.driver_name || ''}
                      onChange={(e) => handleTruckChange(index, e)}
                      className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all text-gray-900"
                      placeholder="Enter driver name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Driver Mobile Number
                    </label>
                    <input
                      type="tel"
                      name="driver_mobile"
                      value={truck.driver_mobile || ''}
                      onChange={(e) => handleTruckChange(index, e)}
                      className="w-full px-4 py-2.5 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all text-gray-900"
                      placeholder="Enter mobile number"
                    />
                  </div>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addTruck}
              className="flex items-center justify-center w-full md:w-auto px-4 py-2.5 text-primary-600 hover:text-primary-700 hover:bg-primary-50 border-2 border-dashed border-primary-300 rounded-lg transition-all font-medium text-sm mt-2"
            >
              <Plus className="h-5 w-5 mr-2" />
              Add Another Truck
            </button>
          </div>

          {/* Form Actions */}
          <div className="flex flex-col sm:flex-row justify-end gap-3 pt-6 border-t border-gray-200 mt-8">
            <button
              type="button"
              onClick={() => navigate('/dashboard/orders')}
              className="px-6 py-3 border-2 border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 font-medium transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!!successMessage}
              className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium transition-all shadow-md hover:shadow-lg flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Save className="h-5 w-5 mr-2" />
              {successMessage ? 'Redirecting...' : 'Place Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NewOrder;
