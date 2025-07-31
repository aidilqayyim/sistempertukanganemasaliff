import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
import PaymentSummary from './PaymentSummary';

const PurchaseDetails = () => {
  const [data, setData] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
    
  const search = new URLSearchParams(useLocation().search);
  const purchaseno = search.get("purchaseNo");

  // Fetch purchase data
  useEffect(() => {
    if (!purchaseno) return;

    const getData = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from('purchase')
        .select('*, inventory(*)')
        .ilike('purchaseno', purchaseno)
        .limit(1)
        .single();

      if (error) {
        setError(error.message);
      } else {
        setData(data);
        setEditData(JSON.parse(JSON.stringify(data))); // Create a deep copy for editing
        setItemSearch(data.inventory.itemid); // Initialize item search with current itemid
      }
      setLoading(false);
    };
    getData();
  }, [purchaseno]);

  // Fetch current gold price
  useEffect(() => {
    const getGoldPrice = async () => {
      const { error } = await supabase
        .from('goldprice')
        .select('*')
        .order('dateupdated', { ascending: false })
        .limit(1)
        .single();

      if (error) setError(error.message);
    };

    getGoldPrice();
  }, []);

  const handleEditToggle = () => {
    if (isEditMode) {
      // If we're exiting edit mode without saving, reset the form
      setEditData(JSON.parse(JSON.stringify(data)));
      setItemSearch(data.inventory.itemid);
    }
    setIsEditMode(!isEditMode);
  };

  const handleSave = async () => {
    const {
      customername,
      phoneno,
      icno, // Added ICNO field
      inventory,
      purchaseno
    } = editData;
  
    // Check required fields - added icno to validation
    if (!customername || !phoneno || !icno || !inventory?.itemid) {
      window.alert("Please fill in all required fields including item selection.");
      return;
    }
  
    setLoading(true);
  
    const { error: purchaseError } = await supabase
      .from('purchase')
      .update({
        customername,
        phoneno,
        icno, // Added ICNO to update
        itemid: inventory.itemid
      })
      .eq('purchaseno', purchaseno);
  
    if (purchaseError) {
      setError(purchaseError.message);
    } else {
      const { data: updatedData, error: refreshError } = await supabase
        .from('purchase')
        .select('*, inventory(*)')
        .eq('purchaseno', purchaseno)
        .single();
  
      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        setIsEditMode(false);
      }
    }
  
    setLoading(false);
    window.location.reload();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    // Determine if it's an inventory field
    if (name in editData.inventory) {
      setEditData(prev => ({
        ...prev,
        inventory: { ...prev.inventory, [name]: value }
      }));
    } else {
      setEditData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSearchClick = () => {
    window.open(
      '/inventory/itemPopup',
      'SearchPopup',
      'width=800,height=600,resizable=yes,scrollbars=yes'
    );
  };

  // Listen for selected item from popup
  useEffect(() => {
    const handleMessage = async (event) => {
      if (event.data?.selectedItem && isEditMode) {
        setItemSearch(event.data.selectedItem);
          
        // Fetch the inventory data for the selected item
        const { data: inventoryData, error } = await supabase
          .from('inventory')
          .select('*')
          .eq('itemid', event.data.selectedItem)
          .single();
        
        if (error) {
          setError(error.message);
          return;
        }
          
        // Update the editData with the new inventory information
        setEditData(prev => ({
          ...prev,
          itemid: event.data.selectedItem,
          inventory: inventoryData
        }));
      }
    };
      
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isEditMode]);

  if (error) window.alert(`Error: ${error}`);
  if (loading) return <div className='text-gray-600 text-sm p-6'>Loading...</div>;
  if (!data) return <div className='text-gray-600 text-sm p-6'>Loading purchase details</div>;
  
  const formData = isEditMode ? editData : data;

  return (
    <div className='px-4 py-2'>
      <div className='flex items-center justify-between mb-4'>
        <h1 className='text-2xl font-semibold text-gray-700'>Purchase Details</h1>
        <div className='text-5xl font-bold text-red-500'>{formData.purchaseno}</div>
      </div>

      <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
        <h1 className='font-semibold'>Purchase Information</h1>
        <div className='space-x-2'>
          <button onClick={handleEditToggle} className='bg-gray-800 text-white px-4 py-1 rounded text-sm'>{isEditMode ? 'Cancel' : 'Settings'}</button>
          {isEditMode ? (
            <button onClick={handleSave} disabled={loading} className='bg-gray-800 text-white px-4 py-1 rounded text-sm'>{loading ? 'Saving...' : 'Save Changes'}</button>
          ) : ('')}
          </div>
      </div>

      <div className='bg-white px-6 py-4 rounded-b-md shadow-sm mb-4 text-[13.5px]'>
        <div className='grid grid-cols-2 gap-x-6 gap-y-2'>
          <div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Name</label>
              <input 
                type='text'
                name='customername'
                value={formData.customername}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                className={isEditMode ? "border border-gray-300 px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"}
              />
            </div>

            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Tel. No</label>
              <input 
                type='number'
                name='phoneno'
                value={formData.phoneno}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"}
              />
            </div>

            {/* Added ICNO field */}
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>IC No</label>
              <input 
                type='text'
                name='icno'
                value={formData.icno || ''}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"}
              />
            </div>
          </div>

          <div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Purchase No</label>
              <input 
                type='text'
                name='purchaseno'
                value={formData.purchaseno}
                readOnly
                className="border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"
              />
            </div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Timestamp</label>
              <input 
                type='text'
                name='date'
                value={formData.date
                        ? new Date(formData.date)
                            .toLocaleString('en-GB', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: false
                            })
                            .replace(',', '')
                        : '-'}
                readOnly
                className="border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"
              />
            </div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Created By</label>
              <input 
                type='text'
                name='employeecreated'
                value={formData.employeecreated}
                readOnly
                className="border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"
              />
            </div>
          </div>
        </div>
      </div>

      <div className='bg-yellow-600 text-white pl-4 py-3 rounded-t-md'>
        <h1 className='font-semibold'>Item Information and Payment Summary</h1>
      </div>

      <div className='bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm'>
        <div className='flex space-x-5'>
          {/* Item Information Section */}
          <div className='bg-white rounded-md shadow-md mb-6 text-sm w-[55%]'>
            <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
              <h1 className='font-semibold'>Item Information</h1>
            </div>
            <div className='px-7 py-4 text-[12.5px]'>
              <div className='flex justify-between items-center gap-x-4'>
                <div>
                  <label className="block text-gray-600 mb-1">Item ID</label>
                  <div className="flex">
                    <input
                      type="text"
                      value={formData.inventory.itemid}
                      readOnly
                      className={isEditMode ? "border border-gray-300 rounded-l pl-3 py-2 w-36 bg-white focus:outline-none uppercase" : "border border-gray-300 rounded pl-3 py-2 w-36 bg-gray-50 focus:outline-none uppercase" }
                      required
                    />
                    {isEditMode && (
                      <button 
                        onClick={handleSearchClick}
                        className="bg-gray-200 px-3 py-2 border border-gray-300 rounded-r focus:outline-none uppercase"
                      >
                        <Search size={18} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">Type</label>
                  <input
                    type="text"
                    value={formData.inventory.type}
                    readOnly
                    className="border border-gray-300 rounded pl-3 py-2 w-36 bg-gray-50 focus:outline-none uppercase"
                  />
                </div>
              </div>

              <label className="block text-gray-600 mb-1 mt-4">Item Name</label>
              <input
                type="text"
                value={formData.inventory.name}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase mb-4"
              />
            <div className='flex justify-between items-center space-x-3'>
              <div>
                <label className="block text-gray-600 mb-1">Purity</label>
                <input
                  type="text"
                  value={formData.inventory.purity}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-20 bg-gray-50 focus:outline-none uppercase"
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Weight (g)</label>
                <input
                  type="text"
                  value={parseFloat(formData.inventory.weight).toFixed(2)}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-20 bg-gray-50 focus:outline-none uppercase"
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Making Charges (RM)</label>
                <input
                  type="text"
                  value={parseFloat(formData.inventory.makingcharges).toFixed(2)}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-32 bg-gray-50 focus:outline-none uppercase"
                />
              </div>
            </div>
              <label className="block text-gray-600 mb-1 mt-4">Created By</label>
              <input
                type="text"
                value={formData.inventory.employeecreated}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase mb-4"
              />
            </div>
          </div>
          <PaymentSummary />
        </div>    
      </div>
    </div>
  );
};

export default PurchaseDetails;