import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { RootState } from '../../store/store';
import { StatusBadge } from '../../components/StatusBadge';
import { Tooltip } from '../../components/Tooltip';

interface EfficiencyData {
  transaction_id: number;
  order_id: number;
  date: string;
  fuel_volume: number;
  fuel_cost: number;
  previous_odometer: number;
  current_odometer: number;
  distance_km: number;
  efficiency_km_per_l: number;
  driver_name?: string;
  driver_mobile?: string;
}

interface AbnormalReading {
  abnormal_id?: number;
  history_id?: number;
  reading_type: string;
  severity: string;
  previous_reading: number;
  current_reading: number;
  variance_km: number;
  variance_percentage: number;
  detected_at: string;
  resolved?: boolean;
  notes?: string;
}

interface ReconciliationData {
  transaction_id: number;
  order_id: number;
  date: string;
  fuel_consumed_liters: number;
  expected_distance_km: number;
  actual_distance_km: number;
  variance_km: number;
  variance_percentage: number;
  risk_level: string;
  driver_name?: string;
}

interface DriverPerformance {
  driver_name: string;
  driver_mobile?: string;
  total_transactions: number;
  total_fuel_liters: number;
  average_efficiency: number;
  risk_score: number;
}

interface MaintenanceNeed {
  service_type: string;
  service_name: string;
  interval_km: number | null;
  last_service_odometer: number;
  distance_since_service: number;
  services_overdue: number;
  km_overdue: number;
  next_service_odometer: number;
  km_until_next: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  reason: string;
  detection_method: string;
  efficiency_decline_percent?: number;
  recent_efficiency?: number;
  previous_efficiency?: number;
  months_since_service?: number;
}

const OdometerIntelligence = () => {
  const { token } = useSelector((state: RootState) => state.auth);
  const [activeTab, setActiveTab] = useState<'efficiency' | 'abnormal' | 'reconciliation' | 'drivers' | 'reports' | 'maintenance'>('efficiency');
  const [trucks, setTrucks] = useState<any[]>([]);
  const [selectedTruck, setSelectedTruck] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Efficiency data
  const [efficiencyData, setEfficiencyData] = useState<EfficiencyData[]>([]);
  const [avgEfficiency, setAvgEfficiency] = useState(0);

  // Abnormal readings
  const [abnormalReadings, setAbnormalReadings] = useState<AbnormalReading[]>([]);

  // Reconciliation data
  const [reconciliationData, setReconciliationData] = useState<ReconciliationData[]>([]);

  // Driver performance
  const [driverPerformance, setDriverPerformance] = useState<DriverPerformance[]>([]);

  // Reports
  const [efficiencyRanking, setEfficiencyRanking] = useState<any[]>([]);

  // Maintenance detection
  const [maintenanceData, setMaintenanceData] = useState<any>(null);

  useEffect(() => {
    fetchTrucks();
  }, []);

  useEffect(() => {
    if (selectedTruck) {
      if (activeTab === 'efficiency') fetchEfficiency();
      else if (activeTab === 'abnormal') fetchAbnormalReadings();
      else if (activeTab === 'reconciliation') fetchReconciliation();
      else if (activeTab === 'maintenance') fetchMaintenanceDetection();
    }
    if (activeTab === 'drivers') fetchDriverPerformance();
    if (activeTab === 'reports') fetchEfficiencyRanking();
  }, [selectedTruck, activeTab]);

  const fetchTrucks = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/trucks`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTrucks(response.data);
      if (response.data.length > 0 && !selectedTruck) {
        setSelectedTruck(response.data[0].truck_id);
      }
    } catch (err) {
      setError('Failed to fetch trucks');
    }
  };

  const fetchEfficiency = async () => {
    if (!selectedTruck) return;
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/odometer-intelligence/trucks/${selectedTruck}/efficiency`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setEfficiencyData(response.data.efficiency_data || []);
      setAvgEfficiency(response.data.average_efficiency || 0);
    } catch (err) {
      setError('Failed to fetch efficiency data');
    } finally {
      setLoading(false);
    }
  };

  const fetchAbnormalReadings = async () => {
    if (!selectedTruck) return;
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/odometer-intelligence/trucks/${selectedTruck}/abnormal-readings`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setAbnormalReadings(response.data.abnormal_readings || []);
    } catch (err) {
      setError('Failed to fetch abnormal readings');
    } finally {
      setLoading(false);
    }
  };

  const fetchReconciliation = async () => {
    if (!selectedTruck) return;
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/odometer-intelligence/trucks/${selectedTruck}/reconciliation?expectedEfficiency=5`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setReconciliationData(response.data.reconciliations || []);
    } catch (err) {
      setError('Failed to fetch reconciliation data');
    } finally {
      setLoading(false);
    }
  };

  const fetchDriverPerformance = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/odometer-intelligence/drivers/performance`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setDriverPerformance(response.data.drivers || []);
    } catch (err) {
      setError('Failed to fetch driver performance');
    } finally {
      setLoading(false);
    }
  };

  const fetchEfficiencyRanking = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/odometer-intelligence/reports/efficiency-ranking?limit=50`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setEfficiencyRanking(response.data.rankings || []);
    } catch (err) {
      setError('Failed to fetch efficiency ranking');
    } finally {
      setLoading(false);
    }
  };

  const fetchMaintenanceDetection = async () => {
    if (!selectedTruck) return;
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/odometer-intelligence/trucks/${selectedTruck}/maintenance-detection`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMaintenanceData(response.data);
    } catch (err) {
      setError('Failed to fetch maintenance detection data');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Odometer Intelligence</h1>
        <p className="text-gray-600 mt-2">Fuel efficiency, anomaly detection, and performance analytics</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Truck Selector */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Select Truck
        </label>
        <select
          value={selectedTruck || ''}
          onChange={(e) => setSelectedTruck(Number(e.target.value))}
          className="w-full md:w-64 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="">Select a truck</option>
          {trucks.map((truck) => (
            <option key={truck.truck_id} value={truck.truck_id}>
              {truck.platno} {truck.odometer ? `(${parseFloat(truck.odometer).toLocaleString()} km)` : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          {(['efficiency', 'abnormal', 'reconciliation', 'drivers', 'reports', 'maintenance'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1).replace(/([A-Z])/g, ' $1')}
              {tab === 'maintenance' && maintenanceData && maintenanceData.summary.critical_count > 0 && (
                <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800">
                  {maintenanceData.summary.critical_count}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Content */}
      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <p className="mt-2 text-gray-600">Loading...</p>
        </div>
      ) : (
        <>
          {/* Efficiency Tab */}
          {activeTab === 'efficiency' && selectedTruck && (
            <div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-gray-600">Average Fuel Efficiency</p>
                      <Tooltip content="Average kilometers per liter of fuel consumed" />
                    </div>
                    <p className="text-3xl font-bold text-blue-600">{avgEfficiency.toFixed(2)} KM/L</p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full bg-white border border-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        <div className="flex items-center gap-1">
                          Distance (KM)
                          <Tooltip content="Distance traveled between odometer readings" />
                        </div>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fuel (L)</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        <div className="flex items-center gap-1">
                          Efficiency (KM/L)
                          <Tooltip content="Kilometers per liter" />
                        </div>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Driver</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {efficiencyData.map((item) => (
                      <tr key={item.transaction_id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {new Date(item.date).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.distance_km.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.fuel_volume.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span className={`font-semibold ${
                            item.efficiency_km_per_l >= 5 ? 'text-green-600' :
                            item.efficiency_km_per_l >= 3 ? 'text-yellow-600' : 'text-red-600'
                          }`}>
                            {item.efficiency_km_per_l.toFixed(2)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.driver_name || 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Abnormal Readings Tab */}
          {activeTab === 'abnormal' && selectedTruck && (
            <div>
              <div className="mb-4">
                <h2 className="text-xl font-semibold text-gray-800">
                  Abnormal Odometer Readings ({abnormalReadings.length})
                </h2>
              </div>
              <div className="space-y-4">
                {abnormalReadings.map((reading, index) => (
                  <div
                    key={index}
                    className={`border rounded-lg p-4 ${
                      reading.severity === 'critical' ? 'border-red-300 bg-red-50' :
                      reading.severity === 'warning' ? 'border-yellow-300 bg-yellow-50' :
                      'border-gray-300 bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <StatusBadge status={reading.reading_type} />
                          <span className={`text-sm font-semibold ${
                            reading.severity === 'critical' ? 'text-red-700' : 'text-yellow-700'
                          }`}>
                            {reading.severity.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700 mb-2">{reading.notes}</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <span className="text-gray-600">Previous:</span>
                            <span className="ml-2 font-semibold">{reading.previous_reading.toLocaleString()} km</span>
                          </div>
                          <div>
                            <span className="text-gray-600">Current:</span>
                            <span className="ml-2 font-semibold">{reading.current_reading.toLocaleString()} km</span>
                          </div>
                          <div>
                            <span className="text-gray-600">Variance:</span>
                            <span className="ml-2 font-semibold">{reading.variance_km.toFixed(2)} km</span>
                          </div>
                          <div>
                            <span className="text-gray-600">Detected:</span>
                            <span className="ml-2">{new Date(reading.detected_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                {abnormalReadings.length === 0 && (
                  <div className="text-center py-12 text-gray-500">
                    No abnormal readings detected
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Reconciliation Tab */}
          {activeTab === 'reconciliation' && selectedTruck && (
            <div>
              <div className="mb-4">
                <h2 className="text-xl font-semibold text-gray-800">Fuel vs Distance Reconciliation</h2>
                <p className="text-sm text-gray-600 mt-1">Compare expected vs actual distance based on fuel consumption</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full bg-white border border-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fuel (L)</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Expected (KM)</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actual (KM)</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Variance</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {reconciliationData.map((item) => (
                      <tr key={item.transaction_id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {new Date(item.date).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.fuel_consumed_liters.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.expected_distance_km.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.actual_distance_km.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span className={`font-semibold ${
                            Math.abs(item.variance_percentage) > 20 ? 'text-red-600' :
                            Math.abs(item.variance_percentage) > 10 ? 'text-yellow-600' : 'text-green-600'
                          }`}>
                            {item.variance_km.toFixed(2)} km ({item.variance_percentage.toFixed(1)}%)
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <StatusBadge status={item.risk_level} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Driver Performance Tab */}
          {activeTab === 'drivers' && (
            <div>
              <div className="mb-4">
                <h2 className="text-xl font-semibold text-gray-800">Driver Performance</h2>
                <p className="text-sm text-gray-600 mt-1">Fuel efficiency and risk scores by driver</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full bg-white border border-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Driver</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transactions</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total Fuel (L)</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        <div className="flex items-center gap-1">
                          Avg Efficiency
                          <Tooltip content="Average kilometers per liter" />
                        </div>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        <div className="flex items-center gap-1">
                          Risk Score
                          <Tooltip content="Risk score based on fuel efficiency (0-100)" />
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {driverPerformance.map((driver, index) => (
                      <tr key={index}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {driver.driver_name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {driver.driver_mobile || 'N/A'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {driver.total_transactions}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {driver.total_fuel_liters.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span className={`font-semibold ${
                            driver.average_efficiency >= 5 ? 'text-green-600' :
                            driver.average_efficiency >= 3 ? 'text-yellow-600' : 'text-red-600'
                          }`}>
                            {driver.average_efficiency.toFixed(2)} KM/L
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="w-24 bg-gray-200 rounded-full h-2 mr-2">
                              <div
                                className={`h-2 rounded-full ${
                                  driver.risk_score >= 60 ? 'bg-red-500' :
                                  driver.risk_score >= 40 ? 'bg-yellow-500' : 'bg-green-500'
                                }`}
                                style={{ width: `${driver.risk_score}%` }}
                              ></div>
                            </div>
                            <span className="text-sm font-semibold">{driver.risk_score}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Reports Tab */}
          {activeTab === 'reports' && (
            <div>
              <div className="mb-4">
                <h2 className="text-xl font-semibold text-gray-800">Truck Efficiency Ranking</h2>
                <p className="text-sm text-gray-600 mt-1">Ranked by average fuel efficiency</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full bg-white border border-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rank</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Plate Number</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transactions</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total Fuel (L)</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total Cost</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Avg Efficiency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {efficiencyRanking.map((truck) => (
                      <tr key={truck.truck_id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                          #{truck.rank}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {truck.plate_number}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {truck.total_transactions}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {truck.total_fuel_liters.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {truck.total_cost.toFixed(2)} TZS
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span className={`font-semibold ${
                            truck.average_efficiency >= 5 ? 'text-green-600' :
                            truck.average_efficiency >= 3 ? 'text-yellow-600' : 'text-red-600'
                          }`}>
                            {truck.average_efficiency.toFixed(2)} KM/L
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Maintenance Detection Tab */}
          {activeTab === 'maintenance' && selectedTruck && maintenanceData && (
            <div>
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-gray-800">Maintenance Detection</h2>
                <p className="text-sm text-gray-600 mt-1">Automatic detection of maintenance needs based on distance, efficiency, and time</p>
              </div>

              {/* Overall Status */}
              <div className={`mb-6 rounded-lg p-4 border-2 ${
                maintenanceData.overall_status === 'critical' ? 'bg-red-50 border-red-300' :
                maintenanceData.overall_status === 'attention_needed' ? 'bg-yellow-50 border-yellow-300' :
                maintenanceData.overall_status === 'due_soon' ? 'bg-blue-50 border-blue-300' :
                'bg-green-50 border-green-300'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-800">Overall Status</h3>
                    <p className={`text-2xl font-bold mt-1 ${
                      maintenanceData.overall_status === 'critical' ? 'text-red-700' :
                      maintenanceData.overall_status === 'attention_needed' ? 'text-yellow-700' :
                      maintenanceData.overall_status === 'due_soon' ? 'text-blue-700' :
                      'text-green-700'
                    }`}>
                      {maintenanceData.summary.recommendation}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-600">Total Needs</p>
                    <p className="text-3xl font-bold text-gray-800">{maintenanceData.summary.total_maintenance_needs}</p>
                  </div>
                </div>
              </div>

              {/* Truck Information */}
              <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-3">Truck Information</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Current Odometer:</span>
                    <p className="font-semibold text-gray-900">{maintenanceData.truck.current_odometer.toLocaleString()} km</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Distance Since Last Service:</span>
                    <p className="font-semibold text-gray-900">{maintenanceData.truck.distance_since_last_service.toLocaleString()} km</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Months Since Service:</span>
                    <p className="font-semibold text-gray-900">{maintenanceData.truck.months_since_last_service} months</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Total Distance Traveled:</span>
                    <p className="font-semibold text-gray-900">{maintenanceData.truck.total_distance_traveled.toLocaleString()} km</p>
                  </div>
                </div>
              </div>

              {/* Efficiency Analysis */}
              {maintenanceData.efficiency_analysis && (
                <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6">
                  <h3 className="text-lg font-semibold text-gray-800 mb-3">Efficiency Analysis</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Recent Efficiency:</span>
                      <p className={`font-semibold ${
                        maintenanceData.efficiency_analysis.recent_efficiency >= 5 ? 'text-green-600' :
                        maintenanceData.efficiency_analysis.recent_efficiency >= 3 ? 'text-yellow-600' : 'text-red-600'
                      }`}>
                        {maintenanceData.efficiency_analysis.recent_efficiency.toFixed(2)} KM/L
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-600">Previous Efficiency:</span>
                      <p className="font-semibold text-gray-900">{maintenanceData.efficiency_analysis.previous_efficiency.toFixed(2)} KM/L</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Efficiency Decline:</span>
                      <p className={`font-semibold ${
                        maintenanceData.efficiency_analysis.efficiency_decline_percent > 20 ? 'text-red-600' :
                        maintenanceData.efficiency_analysis.efficiency_decline_percent > 10 ? 'text-yellow-600' : 'text-green-600'
                      }`}>
                        {maintenanceData.efficiency_analysis.efficiency_decline_percent.toFixed(1)}%
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-600">Trend:</span>
                      <p className={`font-semibold ${
                        maintenanceData.efficiency_analysis.efficiency_trend === 'declining' ? 'text-red-600' :
                        maintenanceData.efficiency_analysis.efficiency_trend === 'improving' ? 'text-green-600' : 'text-gray-600'
                      }`}>
                        {maintenanceData.efficiency_analysis.efficiency_trend.toUpperCase()}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Maintenance Needs */}
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-800 mb-3">
                  Maintenance Needs ({maintenanceData.maintenance_needs.length})
                </h3>
                {maintenanceData.maintenance_needs.length === 0 ? (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-center">
                    <p className="text-green-700 font-semibold">✅ No immediate maintenance needed</p>
                    <p className="text-sm text-green-600 mt-2">Your truck is in good condition based on current data.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {maintenanceData.maintenance_needs.map((need: MaintenanceNeed, index: number) => (
                      <div
                        key={index}
                        className={`border-2 rounded-lg p-4 ${
                          need.priority === 'critical' ? 'bg-red-50 border-red-300' :
                          need.priority === 'high' ? 'bg-yellow-50 border-yellow-300' :
                          'bg-blue-50 border-blue-300'
                        }`}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h4 className="text-lg font-semibold text-gray-800">{need.service_name}</h4>
                            <span className={`inline-block mt-1 px-2 py-1 rounded text-xs font-semibold ${
                              need.priority === 'critical' ? 'bg-red-200 text-red-800' :
                              need.priority === 'high' ? 'bg-yellow-200 text-yellow-800' :
                              'bg-blue-200 text-blue-800'
                            }`}>
                              {need.priority.toUpperCase()} PRIORITY
                            </span>
                          </div>
                        </div>
                        <p className="text-sm text-gray-700 mb-3">{need.reason}</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          {need.interval_km && (
                            <>
                              <div>
                                <span className="text-gray-600">Service Interval:</span>
                                <p className="font-semibold text-gray-900">{need.interval_km.toLocaleString()} km</p>
                              </div>
                              <div>
                                <span className="text-gray-600">Distance Since Service:</span>
                                <p className="font-semibold text-gray-900">{need.distance_since_service.toLocaleString()} km</p>
                              </div>
                              <div>
                                <span className="text-gray-600">KM Until Next Service:</span>
                                <p className="font-semibold text-gray-900">{need.km_until_next.toLocaleString()} km</p>
                              </div>
                              <div>
                                <span className="text-gray-600">Services Overdue:</span>
                                <p className="font-semibold text-red-600">{need.services_overdue}</p>
                              </div>
                            </>
                          )}
                          {need.efficiency_decline_percent !== undefined && (
                            <>
                              <div>
                                <span className="text-gray-600">Efficiency Decline:</span>
                                <p className="font-semibold text-red-600">{need.efficiency_decline_percent.toFixed(1)}%</p>
                              </div>
                              <div>
                                <span className="text-gray-600">Recent Efficiency:</span>
                                <p className="font-semibold text-gray-900">{need.recent_efficiency?.toFixed(2)} KM/L</p>
                              </div>
                            </>
                          )}
                          {need.months_since_service !== undefined && (
                            <div>
                              <span className="text-gray-600">Months Since Service:</span>
                              <p className="font-semibold text-gray-900">{need.months_since_service.toFixed(1)} months</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default OdometerIntelligence;
