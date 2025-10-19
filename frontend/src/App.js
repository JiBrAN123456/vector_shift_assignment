import { useState } from 'react';

const IntegrationCard = ({ name, icon, color, isConnected, isConnecting, onConnect }) => (
  <div 
    className={`relative overflow-hidden rounded-xl p-6 transition-all duration-300 cursor-pointer
      ${isConnected ? 'bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-400' : 
      'bg-white border-2 border-gray-200 hover:border-indigo-400 hover:shadow-lg'}`}
    onClick={!isConnected && !isConnecting ? onConnect : undefined}
  >
    <div className="flex items-center justify-between mb-4">
      <div className={`text-4xl ${color}`}>{icon}</div>
      {isConnected && (
        <div className="flex items-center gap-2 text-green-600">
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          <span className="font-semibold">Connected</span>
        </div>
      )}
    </div>
    <h3 className="text-xl font-bold text-gray-800 mb-2">{name}</h3>
    <p className="text-sm text-gray-600 mb-4">
      {isConnected ? 'Successfully connected and ready to load data' : 'Click to connect your account'}
    </p>
    <button
      className={`w-full py-2 px-4 rounded-lg font-medium transition-all duration-200
        ${isConnected ? 'bg-green-100 text-green-700 cursor-default' :
        isConnecting ? 'bg-gray-100 text-gray-500 cursor-wait' :
        'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95'}`}
      disabled={isConnected || isConnecting}
    >
      {isConnected ? 'Connected ✓' : isConnecting ? 'Connecting...' : 'Connect'}
    </button>
  </div>
);

const DataViewer = ({ data, onClear, onLoad, isLoading }) => (
  <div className="bg-white rounded-xl p-6 shadow-md border border-gray-200">
    <div className="flex items-center justify-between mb-4">
      <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
        <span className="text-2xl">📊</span>
        Integration Data
      </h3>
      <div className="flex gap-2">
        <button
          onClick={onLoad}
          disabled={isLoading}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              Loading...
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Load Data
            </>
          )}
        </button>
        {data && (
          <button
            onClick={onClear}
            className="px-4 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 transition-colors"
          >
            Clear
          </button>
        )}
      </div>
    </div>
    <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 max-h-96 overflow-auto">
      {data ? (
        <pre className="text-sm text-gray-800 whitespace-pre-wrap font-mono">{data}</pre>
      ) : (
        <p className="text-gray-500 text-center py-8">No data loaded yet. Click "Load Data" to fetch integration items.</p>
      )}
    </div>
  </div>
);

const integrationConfigs = {
  Airtable: { icon: '📋', color: 'text-orange-500' },
  Notion: { icon: '📝', color: 'text-gray-800' },
  HubSpot: { icon: '🎯', color: 'text-orange-600' }
};

const endpointMapping = {
  Airtable: 'airtable',
  Notion: 'notion',
  HubSpot: 'hubspot'
};

async function apiCall(url, method = 'GET', body = null) {
  const options = { method };
  if (body) {
    options.body = body;
  }
  const response = await fetch(url, options);
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || 'API call failed');
  }
  return response.json();
}

export default function App() {
  const [userId, setUserId] = useState('TestUser');
  const [orgId, setOrgId] = useState('TestOrg');
  const [connectedIntegrations, setConnectedIntegrations] = useState({});
  const [connectingIntegrations, setConnectingIntegrations] = useState({});
  const [credentials, setCredentials] = useState({});
  const [loadedData, setLoadedData] = useState(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState(null);

  const handleConnect = async (integrationType) => {
    try {
      setConnectingIntegrations(prev => ({ ...prev, [integrationType]: true }));
      const endpoint = endpointMapping[integrationType];
      const formData = new FormData();
      formData.append('user_id', userId);
      formData.append('org_id', orgId);
      
      const authURL = await apiCall(`http://localhost:8000/integrations/${endpoint}/authorize`, 'POST', formData);
      const newWindow = window.open(authURL, `${integrationType} Authorization`, 'width=600,height=600');

      const pollTimer = window.setInterval(() => {
        if (newWindow?.closed !== false) {
          window.clearInterval(pollTimer);
          handleWindowClosed(integrationType, endpoint);
        }
      }, 200);
    } catch (e) {
      setConnectingIntegrations(prev => ({ ...prev, [integrationType]: false }));
      alert(e.message || 'Error connecting');
    }
  };

  const handleWindowClosed = async (integrationType, endpoint) => {
    try {
      const formData = new FormData();
      formData.append('user_id', userId);
      formData.append('org_id', orgId);
      const creds = await apiCall(`http://localhost:8000/integrations/${endpoint}/credentials`, 'POST', formData);
      
      if (creds) {
        setConnectedIntegrations(prev => ({ ...prev, [integrationType]: true }));
        setCredentials(prev => ({ ...prev, [integrationType]: creds }));
        setSelectedIntegration(integrationType);
      }
      setConnectingIntegrations(prev => ({ ...prev, [integrationType]: false }));
    } catch (e) {
      setConnectingIntegrations(prev => ({ ...prev, [integrationType]: false }));
      alert(e.message || 'Error retrieving credentials');
    }
  };

  const handleLoadData = async () => {
    if (!selectedIntegration) return;
    
    try {
      setIsLoadingData(true);
      const endpoint = endpointMapping[selectedIntegration];
      const formData = new FormData();
      formData.append('credentials', JSON.stringify(credentials[selectedIntegration]));
      
      const data = await apiCall(`http://localhost:8000/integrations/${endpoint}/load`, 'POST', formData);
      setLoadedData(JSON.stringify(data, null, 2));
      console.log('Loaded data:', data);
    } catch (e) {
      alert(e.message || 'Error loading data');
    } finally {
      setIsLoadingData(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-white mb-3 drop-shadow-lg">
            🚀 VectorShift Integrations
          </h1>
          <p className="text-xl text-white/90 drop-shadow">
            Connect your favorite platforms seamlessly
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl p-8 mb-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center gap-2">
              <span className="text-3xl">⚙️</span>
              Configuration
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">User ID</label>
                <input
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                  placeholder="Enter user ID"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Organization ID</label>
                <input
                  type="text"
                  value={orgId}
                  onChange={(e) => setOrgId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                  placeholder="Enter organization ID"
                />
              </div>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center gap-2">
              <span className="text-3xl">🔌</span>
              Available Integrations
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {Object.entries(integrationConfigs).map(([name, config]) => (
                <IntegrationCard
                  key={name}
                  name={name}
                  icon={config.icon}
                  color={config.color}
                  isConnected={connectedIntegrations[name]}
                  isConnecting={connectingIntegrations[name]}
                  onConnect={() => handleConnect(name)}
                />
              ))}
            </div>
          </div>

          {selectedIntegration && connectedIntegrations[selectedIntegration] && (
            <DataViewer
              data={loadedData}
              onClear={() => setLoadedData(null)}
              onLoad={handleLoadData}
              isLoading={isLoadingData}
            />
          )}
        </div>

        <div className="text-center text-white/80 text-sm">
          <p>Built with React, FastAPI, and modern web technologies</p>
        </div>
      </div>
    </div>
  );
}