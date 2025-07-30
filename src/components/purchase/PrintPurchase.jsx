import React, { useRef, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import logoImage from '../assets/logo-transparent.png';

const PrintPurchase = () => {
  const [purchaseData, setPurchaseData] = useState(null);
  const [goldPrice, setGoldPrice] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const invoiceRef = useRef(null);
  const search = new URLSearchParams(useLocation().search);
  const purchaseNo = search.get("purchaseNo");

  // Fetch purchase data from database
  useEffect(() => {
    if (!purchaseNo) {
      setError('No purchase number provided');
      setLoading(false);
      return;
    }

    const fetchPurchaseData = async () => {
      try {
        // Fetch purchase data with inventory details
        const { data, error } = await supabase
          .from('purchase')
          .select('*, inventory(*)')
          .ilike('purchaseno', purchaseNo)
          .limit(1)
          .single();

        if (error) {
          setError(error.message);
        } else {
          setPurchaseData(data);
        }
      } catch (err) {
        setError('Error fetching purchase data');
      }
    };

    const fetchGoldPrice = async () => {
      try {
        const { data, error } = await supabase
          .from('goldprice')
          .select('*')
          .order('dateupdated', { ascending: false })
          .limit(1)
          .single();

        if (error) {
          setError(error.message);
        } else {
          setGoldPrice(data.price);
        }
      } catch (err) {
        setError('Error fetching gold price');
      }
    };

    Promise.all([fetchPurchaseData(), fetchGoldPrice()])
      .finally(() => setLoading(false));
  }, [purchaseNo]);
  
  // Function to handle print
  const handlePrint = () => {
    const printContents = invoiceRef.current.innerHTML;
    const originalContents = document.body.innerHTML;
    
    const printStyles = `
    @page {
        size: A5 landscape;
        margin: 0;
    }
    html, body {
        margin: 0;
        padding: 5px 10px;
        height: 100%;
    }
    .print-container {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
    }
    `;
    
    document.body.innerHTML = `
      <style>${printStyles}</style>
      <div class="print-container">${printContents}</div>
    `;
    
    window.print();
    
    // Restore original content after printing
    document.body.innerHTML = originalContents;
    
    // Reattach event handlers by forcing a re-render
    window.location.reload();
  };

  // Auto-trigger print dialog when component mounts and data is loaded
  useEffect(() => {
    if (purchaseData && goldPrice && !loading) {
      // Small timeout to ensure the component is fully rendered
      const timer = setTimeout(() => {
        handlePrint();
      }, 500);
      
      return () => clearTimeout(timer);
    }
  }, [purchaseData, goldPrice, loading]);

  // Format date function
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB'); // DD/MM/YYYY format
  };

  // Calculate gold price based on weight and current gold price
  const calculateGoldPrice = () => {
    if (!purchaseData?.inventory?.weight || !goldPrice) return '0.00';
    const weight = parseFloat(purchaseData.inventory.weight) || 0;
    const price = parseFloat(goldPrice) || 0;
    return (weight * price).toFixed(2);
  };

  // Calculate total amount
  const calculateTotal = () => {
    if (!purchaseData?.inventory) return '0.00';
    
    const goldAmount = parseFloat(calculateGoldPrice()) || 0;
    const workmanship = parseFloat(purchaseData.workmanship) || 0;
    const makingCharges = parseFloat(purchaseData.inventory.makingcharges) || 0;
    
    return (goldAmount + workmanship + makingCharges).toFixed(2);
  };

  // Show loading or error states
  if (loading) {
    return (
      <div className="bg-white w-full h-full flex justify-center items-center p-4">
        <div className="text-center">
          <p className="text-lg">Loading purchase data...</p>
        </div>
      </div>
    );
  }

  if (error || !purchaseData) {
    return (
      <div className="bg-white w-full h-full flex justify-center items-center p-4">
        <div className="text-center">
          <p className="text-lg text-red-600">Error: {error || 'Purchase not found'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white w-full h-full flex justify-center items-center p-2">
      {/* A5 Landscape Container */}
      <div ref={invoiceRef} className="w-[210mm] min-h-[148mm] bg-white shadow-md rounded-md overflow-hidden flex flex-col">
        {/* Invoice Header */}
        <div className="flex justify-between items-center p-2 border-b border-gray-200">
          <div className="flex items-center">
            <img src={logoImage} alt="Pertukangan Emas Aliff" className="h-12 mr-3" />
            <div>
              <h1 className="text-2xl font-bold text-gray-700">Pertukangan Emas Aliff</h1>
              <p className="text-xs text-gray-500">Jewelry Repair Services</p>
              <p className="text-xs text-gray-500">Tel: 03-1234 5678</p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-2xl font-bold text-[#059669]">USED GOLD INVOICE</h2>
            <p className="text-xs text-gray-500">Ref: {purchaseData.purchaseno}</p>
            <p className="text-xs text-gray-500">Date: {formatDate(purchaseData.date)}</p>
          </div>
        </div>

        {/* Invoice Body */}
        <div className="p-2 flex-grow flex flex-col">
          {/* Customer and Information Row */}
          <div className="flex justify-between mb-2">
            <div className="w-1/2 pr-1">
              <div className="bg-gray-50 p-2 rounded-md">
                <div className="flex mb-1">
                  <span className="text-xs font-medium text-gray-500 w-20">Customer:</span>
                  <span className="text-xs font-semibold">{purchaseData.customername}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Item Type:</span>
                  <span className="text-xs">{purchaseData.inventory.type}</span>
                </div>
              </div>
            </div>
            <div className="w-1/2 pl-1">
              <div className="bg-gray-50 p-2 rounded-md">
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Salesperson:</span>
                  <span className="text-xs">{purchaseData.employeecreated}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Payment:</span>
                  <span className="text-xs">{purchaseData.paymenttype || 'N/A'}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Gold Rate:</span>
                  <span className="text-xs">RM {goldPrice}/gram</span>
                </div>
              </div>
            </div>
          </div>

          {/* Item Details */}
          <div className="mb-2">
            <div className="overflow-x-auto">
                <table className="min-w-full bg-white border border-gray-200 table-fixed">
                <thead>
                    <tr className="bg-gray-100">
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Item Code</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words w-32">Description</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Weight (g)</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">RM/gram</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Gold Price</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Workmanship</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Total (RM)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{purchaseData.inventory.itemid}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words w-32">{purchaseData.inventory.name}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{parseFloat(purchaseData.inventory.weight).toFixed(2)}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{goldPrice}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{calculateGoldPrice()}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{parseFloat(purchaseData.workmanship || 0).toFixed(2)}</td>
                    <td className="py-1 px-2 text-xs font-bold border-t border-gray-200 whitespace-normal break-words">{calculateTotal()}</td>
                    </tr>
                </tbody>
                </table>
            </div>
           </div>

          {/* Payment Summary */}
          <div className="flex justify-end mb-auto">
            <div className="w-1/3">
              <div className="bg-gray-50 p-2 rounded-md">
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-medium text-gray-500">Subtotal:</span>
                  <span className="text-xs">RM {calculateGoldPrice()}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-medium text-gray-500">Workmanship:</span>
                  <span className="text-xs">RM {parseFloat(purchaseData.workmanship || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-medium text-gray-500">Making Charges:</span>
                  <span className="text-xs">RM {parseFloat(purchaseData.inventory.makingcharges || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-xs text-gray-700">TOTAL:</span>
                  <span className="text-sm text-[#059669]">RM {calculateTotal()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Details */}
          <div className="flex justify-end mb-2">
            <div className="w-1/3">
              <div className="bg-blue-50 p-2 rounded-md">
                <h4 className="text-xs font-semibold text-gray-700 mb-1">Payment Breakdown:</h4>
                {purchaseData.cashamount > 0 && (
                  <div className="flex justify-between mb-1">
                    <span className="text-xs text-gray-600">Cash:</span>
                    <span className="text-xs">RM {parseFloat(purchaseData.cashamount).toFixed(2)}</span>
                  </div>
                )}
                {purchaseData.qramount > 0 && (
                  <div className="flex justify-between mb-1">
                    <span className="text-xs text-gray-600">QR Transfer:</span>
                    <span className="text-xs">RM {parseFloat(purchaseData.qramount).toFixed(2)}</span>
                  </div>
                )}
                {purchaseData.cardamount > 0 && (
                  <div className="flex justify-between mb-1">
                    <span className="text-xs text-gray-600">Card:</span>
                    <span className="text-xs">RM {parseFloat(purchaseData.cardamount).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold border-t pt-1">
                  <span className="text-xs text-gray-700">Total Paid:</span>
                  <span className="text-xs">RM {(parseFloat(purchaseData.cashamount || 0) + parseFloat(purchaseData.qramount || 0) + parseFloat(purchaseData.cardamount || 0)).toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer with Terms */}
          <div className="border-t border-gray-200 pt-3 mt-auto mb-2">
            <div className="mb-1">
              <p className="text-xs font-semibold">Alamat: Lot 4525 - 13- E, Kg Pantai Dalam, Off Jalan Klang Lama, 59200 Kuala Lumpur.</p>
              <p className="text-xs font-semibold">SSM NUMBER - 202503094849 (003716960 - M)</p>
            </div>
            
            <div>
              <p className="text-xs font-semibold">TERMS AND CONDITION</p>
              <ol className="text-xs list-decimal pl-5 pt-0 mb-0">
                <li>SETIAP TEMPAHAN MESTILAH DITINGGALKAN CENGKERAM SEKURANG - KURANGNYA 30% DARIPADA JUMLAH HARGA.</li>
                <li>HARGA AKAN MENGIKUT PASARAN SEMASA KECUALI CENGKEREMNYA MELEBIHI 75% DARIPADA HARGA.</li>
                <li>SURAT INI HANYA SAH SEHINGGA 3 BULAN DARIPADA TARIKH BARANG TEMPAHAN YANG SIAP. SELEPAS ITU AKAN DIKIRA HILANG WANG CENGKERAM</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrintPurchase