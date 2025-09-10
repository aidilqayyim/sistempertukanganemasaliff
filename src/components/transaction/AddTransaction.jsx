import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { UserAuth } from '../../context/AuthContext';

const AddTransaction = () => {
  const navigate = useNavigate();
  const { userData } = UserAuth();
  const [loading, setLoading] = useState(false);

  const getCurrentDateTimeLocal = () => {
    const now = new Date();

    // Convert to Malaysia Time (UTC+8)
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const malaysiaTime = new Date(utc + 8 * 60 * 60000);

    const year = malaysiaTime.getFullYear();
    const month = String(malaysiaTime.getMonth() + 1).padStart(2, '0');
    const day = String(malaysiaTime.getDate()).padStart(2, '0');
    const hours = String(malaysiaTime.getHours()).padStart(2, '0');
    const minutes = String(malaysiaTime.getMinutes()).padStart(2, '0');

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const [form, setForm] = useState({
    customername: '',
    phoneno: '',
    date: getCurrentDateTimeLocal(),
    employeecreated: userData?.username || '',
    itemid: '',
    status: 'open'
  });

  const [isInstallment, setIsInstallment] = useState(false);

  const [itemDetails, setItemDetails] = useState({
    name: '',
    type: '',
    purity: '',
    weight: '0.00',
    makingcharges: '0.00',
    employeecreated: ''
  });

  useEffect(() => {
    if (userData?.username) {
      setForm(prev => ({ ...prev, employeecreated: userData.username }));
    }
  }, [userData]);

  useEffect(() => {
    window.addEventListener('message', receiveMessage, false);
    return () => window.removeEventListener('message', receiveMessage);
  }, []);

  const receiveMessage = async (event) => {
    if (event.origin !== window.location.origin) return;
    if (event.data?.selectedItem) {
      const itemId = event.data.selectedItem;
      setForm(prev => ({ ...prev, itemid: itemId }));

      const { data: inventoryData, error } = await supabase
        .from('inventory')
        .select('*')
        .eq('itemid', itemId)
        .single();

      if (!error && inventoryData) {
        setItemDetails({
          name: inventoryData.name || '',
          type: inventoryData.type || '',
          purity: inventoryData.purity || '',
          weight: inventoryData.weight || '0.00',
          makingcharges: inventoryData.makingcharges || '0.00',
          employeecreated: inventoryData.employeecreated || ''
        });
      }
    }
  };

  const openPopup = () => {
    window.open(
      '/inventory/itemPopup',
      'ItemPopup',
      'width=1100,height=600,scrollbars=yes'
    );
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Ensure item ID is selected
      if (!form.itemid) {
        window.alert('Please select an item before submitting the transaction.');
        return;
      }

      const localDate = form.date;

      let transactionData = {
        ...form,
        date: localDate,
      };

      // Fetch the latest gold price UUID for both transaction and installment
      const { data: goldPriceData, error: goldPriceError } = await supabase
        .from('goldprice')
        .select('priceid')
        .order('dateupdated', { ascending: false })
        .limit(1)
        .single();

      if (goldPriceError) {
        console.error('Error fetching gold price UUID:', goldPriceError);
        window.alert('Error fetching current gold price information.');
        return;
      }

      // Add the current gold price ID to transaction data
      if (isInstallment) {
        transactionData = {
          ...transactionData,
          timeofprice: goldPriceData.priceid
        };
      } else {
        // For regular transactions, add the gold price ID
        transactionData = {
          ...transactionData,
          timeofprice: goldPriceData.priceid
        };
      }

      // Choose table based on installment selection
      const tableName = isInstallment ? 'installments' : 'transaction';
      
      const { error } = await supabase.from(tableName).insert([transactionData]);

      if (error) {
        alert('Insert failed: ' + error.message);
        return;
      }

      // After transaction insert, check item status
      const { data: itemData, error: itemError } = await supabase
        .from('inventory')
        .select('status')
        .eq('itemid', form.itemid)
        .single();

      if (itemError) {
        alert(`${isInstallment ? 'Installment' : 'Transaction'} added but failed to fetch item status: ` + itemError.message);
      } else if (itemData?.status === 'available') {
        await supabase
          .from('inventory')
          .update({ status: 'reserved' })
          .eq('itemid', form.itemid);
      }

      alert(`${isInstallment ? 'Installment' : 'Transaction'} added!`);
      setForm({
        customername: '',
        phoneno: '',
        date: getCurrentDateTimeLocal(),
        employeecreated: userData.username,
        itemid: '',
        status: 'open',
      });

      setItemDetails({
        name: '',
        type: '',
        purity: '',
        weight: '0.00',
        makingcharges: '0.00',
        employeecreated: ''
      });

      setIsInstallment(false);

      // Redirect based on transaction type
      if (isInstallment) {
        navigate('/transaction/installmentsListing');
      } else {
        navigate('/transaction/transactionListing');
      }
    } catch (error) {
      alert(`An error occurred while adding the ${isInstallment ? 'installment' : 'transaction'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-100 min-h-screen px-4 py-2">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold text-gray-700">Add New Transaction</h1>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Customer Info Panel */}
        <div className="bg-yellow-600 text-white py-3 pl-4 rounded-t-md">
          <h2 className="font-semibold">Customer Information</h2>
        </div>

        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-[13.5px]">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Customer Name</label>
                <input
                  type="text"
                  name="customername"
                  value={form.customername}
                  onChange={handleChange}
                  required
                  maxLength={50}
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>

              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Phone No</label>
                <input
                  type="text"
                  name="phoneno"
                  value={form.phoneno}
                  onChange={handleChange}
                  required
                  maxLength={15}
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>
            </div>

            <div>
              <div className="mb-3">
                <label className="block text-gray-600 mb-1">Date & Time</label>
                <input
                  type="datetime-local"
                  name="date"
                  value={form.date}
                  onChange={handleChange}
                  required
                  className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                />
              </div>

              <div className="mb-3 flex gap-4">
                <div className="flex-1">
                  <label className="block text-gray-600 mb-1">Created By</label>
                  <input
                    type="text"
                    name="employeecreated"
                    value={form.employeecreated}
                    readOnly
                    className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-gray-600 mb-1">Payment Plan</label>
                  <div className="flex items-center space-x-4 mt-2">
                    <label className="inline-flex items-center">
                      <input
                        type="radio"
                        name="paymentPlan"
                        value="full"
                        checked={!isInstallment}
                        onChange={() => setIsInstallment(false)}
                        className="form-radio h-4 w-4 text-yellow-600"
                      />
                      <span className="ml-2 text-sm text-gray-700">Full Payment</span>
                    </label>
                    <label className="inline-flex items-center">
                      <input
                        type="radio"
                        name="paymentPlan"
                        value="installment"
                        checked={isInstallment}
                        onChange={() => setIsInstallment(true)}
                        className="form-radio h-4 w-4 text-yellow-600"
                      />
                      <span className="ml-2 text-sm text-gray-700">Installment</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Item Info Panel */}
        <div className="bg-yellow-600 text-white py-3 pl-4 rounded-t-md">
          <h2 className="font-semibold">Item Information</h2>
        </div>

        <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm">
          <div className="grid grid-cols-2 gap-4">
            <div className="">
              <label className="block text-gray-600 mb-1">Item ID</label>
              <div className="flex">
                <input
                  type="text"
                  name="itemid"
                  value={form.itemid}
                  readOnly
                  className="border border-gray-300 rounded-l px-3 py-2 w-full bg-white focus:outline-none uppercase"
                />
                <button
                  type="button"
                  onClick={openPopup}
                  className="bg-gray-200 px-3 py-2 border border-gray-300 rounded-r focus:outline-none"
                >
                  <Search size={18} />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Item Name</label>
              <input
                type="text"
                value={itemDetails.name}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Type</label>
              <input
                type="text"
                value={itemDetails.type}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Purity</label>
              <input
                type="text"
                value={itemDetails.purity}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Weight (g)</label>
              <input
                type="text"
                value={parseFloat(itemDetails.weight).toFixed(2)}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Making Charges (RM)</label>
              <input
                type="text"
                value={parseFloat(itemDetails.makingcharges).toFixed(2)}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-gray-600 mb-1">Created By</label>
              <input
                type="text"
                value={itemDetails.employeecreated}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
              />
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end space-x-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-gray-700 text-white px-6 py-2 rounded hover:bg-gray-800 transition duration-200 disabled:bg-gray-400"
          >
            {loading ? 'Adding...' : 'Add Transaction'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddTransaction;
