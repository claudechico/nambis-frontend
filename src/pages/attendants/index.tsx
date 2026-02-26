import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Edit, Trash2 } from 'lucide-react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';

// Import your AddAttendant and EditAttendant components
import AddAttendant from './AddAttendant';
import EditAttendant from './EditAttendant';

interface Attendant {
  attendance_id: number;
  attendant_name: string;
  phone: string;
  location: string;
  password?: string; // <-- Add this line
}

const AttendantList: React.FC = () => {
  const [attendants, setAttendants] = useState<Attendant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  console.log('the comming attendants are',attendants);
  
  // Controls for modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedAttendant, setSelectedAttendant] = useState<Attendant | null>(null);

  // Search field
  const [searchText, setSearchText] = useState('');

  // Get token from Redux (adjust if needed)
  const token = useSelector((state: RootState) => state.auth.token);

  // New attendant state
  const [newAttendant, setNewAttendant] = useState({
    attendant_name: '',
    phone: '',
    location: '',
    password: '',
  });

  // Fetch attendants on mount
  useEffect(() => {
    fetchAttendants();
  }, []);

  const fetchAttendants = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/attendent`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAttendants(response.data);
      setLoading(false);
    } catch (err) {
      setError('Failed to fetch attendants');
      setLoading(false);
    }
  };

  // Delete an attendant
  const handleDelete = async (attendantId: number) => {
    if (!window.confirm('Are you sure you want to delete this attendant?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_ROUTE_API_URL}/attendent/${attendantId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchAttendants();
    } catch (err) {
      setError('Failed to delete attendant');
    }
  };

  // Edit an attendant
  const handleEdit = (attendant: Attendant) => {
    setSelectedAttendant(attendant);
    setShowEditModal(true);
  };

  // Filter attendants based on search text
  const filteredAttendants = attendants.filter((attendant) =>
    attendant.attendant_name.toLowerCase().includes(searchText.toLowerCase()) ||
    attendant.phone.toLowerCase().includes(searchText.toLowerCase()) ||
    attendant.location.toLowerCase().includes(searchText.toLowerCase())
  );

  // Handle adding a new attendant
  const handleAddAttendant = async () => {
    console.log('Submitting:', newAttendant); // Log the data being submitted
    try {
      await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/attendent`, newAttendant, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchAttendants(); // Refresh the list of attendants
      setShowAddModal(false); // Close the modal
      setNewAttendant({ attendant_name: '', phone: '', location: '', password: '' }); // Reset form
    } catch (err) {
      console.error(err); // Log the error
      setError('Failed to add attendant');
    }
  };

  const updateAttendant = async (attendant: Attendant) => {
    try {
      setError(''); // Clear any previous errors
      const response = await axios.patch(`${import.meta.env.VITE_ROUTE_API_URL}/attendent/${attendant.attendance_id}`, {
        attendant_name: attendant.attendant_name,
        phone: attendant.phone,
        location: attendant.location,
        // Do not include password
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('Update response:', response.data);
      fetchAttendants(); // Refresh the list of attendants
      setShowEditModal(false); // Close the modal
      setSelectedAttendant(null); // Clear selected attendant
    } catch (err: any) {
      console.error('Update error:', err); // Log the error
      const errorMessage = err.response?.data?.message || err.message || 'Failed to update attendant';
      setError(errorMessage);
      // Keep modal open so user can see the error and try again
    }
  };

  // Loading & error states
  if (loading) {
    return <div className="flex justify-center items-center h-64">Loading...</div>;
  }
  if (error) {
    return <div className="text-red-500 text-center">{error}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header: Title, Search, and Add Button */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-6 mt-4">
        <h1 className="text-2xl font-bold text-gray-800">Attendants</h1>
        <div className="flex items-center space-x-4 mt-4 md:mt-0">
          <input
            type="text"
            placeholder="Search attendants..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
          >
            Add New Attendant
          </button>
        </div>
      </div>

      {/* Table Layout */}
      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          {/* Table Header */}
          <thead className="bg-gray-50">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Attendant Name
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Phone
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Location
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredAttendants.length > 0 ? (
              filteredAttendants.map((attendant) => (
                <tr key={attendant.attendance_id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {attendant.attendant_name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {attendant.phone}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {attendant.location}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-3">
                      <button
                        onClick={() => handleEdit(attendant)}
                        className="text-black hover:text-gray-700"
                      >
                        <Edit className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => handleDelete(attendant.attendance_id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="px-6 py-4 text-center text-sm text-gray-500">
                  No attendants found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Attendant Modal */}
      {showAddModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-[600px] max-w-full">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Add New Attendant</h2>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Attendant Name
                </label>
                <input
                  type="text"
                  value={newAttendant.attendant_name}
                  onChange={(e) => setNewAttendant({ ...newAttendant, attendant_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={newAttendant.phone}
                  onChange={(e) => setNewAttendant({ ...newAttendant, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={newAttendant.location}
                  onChange={(e) => setNewAttendant({ ...newAttendant, location: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={newAttendant.password}
                  onChange={(e) => setNewAttendant({ ...newAttendant, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Cancel
              </button>
              <button
                onClick={handleAddAttendant}
                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
              >
                Save Attendant
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Attendant Modal */}
      {showEditModal && selectedAttendant && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-[600px] max-w-full">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Edit Attendant</h2>
              <button 
                onClick={() => {
                  setShowEditModal(false);
                  setSelectedAttendant(null);
                  setError('');
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            
            {error && (
              <div className="mb-4 p-4 bg-red-50 border-l-4 border-red-400 text-red-700 rounded-md">
                <p className="font-medium">{error}</p>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Attendant Name
                </label>
                <input
                  type="text"
                  value={selectedAttendant.attendant_name}
                  onChange={(e) => setSelectedAttendant({ ...selectedAttendant, attendant_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={selectedAttendant.phone}
                  onChange={(e) => setSelectedAttendant({ ...selectedAttendant, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={selectedAttendant.location}
                  onChange={(e) => setSelectedAttendant({ ...selectedAttendant, location: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password (not editable)
                </label>
                <input
                  type="password"
                  value={selectedAttendant.password}
                  readOnly
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowEditModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  // Call the function to update the attendant without changing the password
                  updateAttendant(selectedAttendant);
                }}
                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendantList;
