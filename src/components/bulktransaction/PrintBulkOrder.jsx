import React, { useRef, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import logoImage from '../assets/logo-transparent.png';

const PrintBulkOrder = () => {
  const [bulkOrderData, setBulkOrderData] = useState(null);
  const [items, setItems] = useState([]);
  const [goldPrice, setGoldPrice] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const invoiceRef = useRef(null);
  const search = new URLSearchParams(useLocation().search);
  const bulkno = search.get("bulkNo");

  // Fetch bulk order data from database
  useEffect(() => {
    if (!bulkno) {
      setError('No bulk number provided');
      setLoading(false);
      return;
    }

    const fetchBulkOrderData = async () => {
      try {
        // Get bulk order data
        const { data: bulkData, error: bulkError } = await supabase
          .from('bulkorder')
          .select('*')
          .eq('bulkno', bulkno)
          .single();

        if (bulkError) throw bulkError;

        // Get items in bulk order
        const { data: itemsData, error: itemsError } = await supabase
          .from('bulkorder_items')
          .select('*, inventory(*)')
          .eq('bulkno', bulkno);

        if (itemsError) throw itemsError;

        setBulkOrderData(bulkData);
        setItems(itemsData || []);
        
        // Fetch gold price using timeofprice from bulk order
        if (bulkData.timeofprice) {
          const { data: goldPriceData, error: goldPriceError } = await supabase
            .from('goldprice_bulkorder')
            .select('price')
            .eq('priceid', bulkData.timeofprice)
            .single();

          if (goldPriceError) {
            console.error('Error fetching gold price:', goldPriceError);
            setGoldPrice(0);
          } else {
            setGoldPrice(goldPriceData.price || 0);
          }
        } else {
          setGoldPrice(0);
        }
      } catch (err) {
        setError('Error fetching bulk order data');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchBulkOrderData();
  }, [bulkno]);
  
  // Function to handle print with A4 styling
  const handlePrint = () => {
    const printContents = invoiceRef.current.innerHTML;
    const originalContents = document.body.innerHTML;
    
    const printStyles = `
    @page {
        size: A4;
        margin: 15mm;
    }
    @media print {
        html, body {
            margin: 0;
            padding: 0;
            height: 100vh;
            font-family: Arial, sans-serif;
            -webkit-print-color-adjust: exact;
            color-adjust: exact;
            background-color: white !important;
        }
        .print-container {
            width: 100%;
            min-height: 100vh;
            padding: 10mm;
            box-sizing: border-box;
            display: grid !important;
            grid-template-rows: auto 1fr auto;
            background-color: white !important;
        }
        .summary-section, .payment-section {
            page-break-inside: avoid;
            page-break-before: auto;
        }
        .summary-section {
            margin-top: 20mm;
        }
        .payment-section {
            margin-top: 10mm;
        }
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
    }
    html, body {
        background-color: white !important;
    }
    .print-container {
        width: 100%;
        min-height: 100vh;
        padding: 20px;
        box-sizing: border-box;
        font-family: Arial, sans-serif;
        background-color: white !important;
        display: grid !important;
        grid-template-rows: auto 1fr auto;
    }
    .summary-section, .payment-section {
        page-break-inside: avoid;
        page-break-before: auto;
    }
    .summary-section {
        margin-top: 20px;
    }
    .payment-section {
        margin-top: 10px;
    }
    `;
    
    document.body.innerHTML = `
      <style>${printStyles}</style>
      <div class="print-container grid min-h-screen" style="display: grid; grid-template-rows: auto 1fr auto; min-height: 100vh;">${printContents}</div>
    `;
    
    window.print();
    
    // Restore original content after printing
    document.body.innerHTML = originalContents;
    
    // Reattach event handlers by forcing a re-render
    window.location.reload();
  };

  // Auto-trigger print dialog when component mounts and data is loaded
  useEffect(() => {
    if (bulkOrderData && !loading) {
      const printTimeout = setTimeout(() => {
        handlePrint();
      }, 500);

      const afterPrint = () => {
        window.close();
      };

      window.addEventListener('afterprint', afterPrint);

      return () => {
        clearTimeout(printTimeout);
        window.removeEventListener('afterprint', afterPrint);
      };
    }
  }, [bulkOrderData, loading]);

  // Format date function
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB'); // DD/MM/YYYY format
  };

  const getCurrentDate = () => {
    const today = new Date();
    return `${today.getDate().toString().padStart(2, '0')}/${(today.getMonth() + 1)
      .toString()
      .padStart(2, '0')}/${today.getFullYear()}`;
  };

  const getCurrentTime = () => {
    const now = new Date();
    return now.toLocaleTimeString('en-MY', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  };

  // Show loading or error states
  if (loading) {
    return (
      <div className="bg-white w-full h-full flex justify-center items-center p-4">
        <div className="text-center">
          <p className="text-lg">Loading bulk order data...</p>
        </div>
      </div>
    );
  }

  if (error || !bulkOrderData) {
    return (
      <div className="bg-white w-full h-full flex justify-center items-center p-4">
        <div className="text-center">
          <p className="text-lg text-red-600">Error: {error || 'Bulk order not found'}</p>
        </div>
      </div>
    );
  }

  // Calculate totals
  const totalWeight = items.reduce((sum, item) => {
    return sum + (parseFloat(item.inventory?.weight) || 0);
  }, 0);

  // Format total weight based on decimal places
  const formatTotalWeight = (weight) => {
    const weightStr = weight.toString();
    const decimalIndex = weightStr.indexOf('.');
    
    if (decimalIndex === -1) {
      // No decimal point, format to 2 decimal places
      return weight.toFixed(2);
    }
    
    const decimalPlaces = weightStr.length - decimalIndex - 1;
    
    if (decimalPlaces <= 2) {
      // 0, 1, or 2 decimal places, format to 2
      return weight.toFixed(2);
    } else {
      // More than 2 decimal places, limit to max 4
      return weight.toFixed(4);
    }
  };

  const totalGoldPrice = totalWeight * (parseFloat(goldPrice) || 0);
  const workmanshipPrice = parseFloat(bulkOrderData.workmanship || 0);
  const grandTotal = totalGoldPrice + workmanshipPrice;

  const calculatePaymentTotal = () => {
    const cashAmount = parseFloat(bulkOrderData.cashamount || 0);
    const qrAmount = parseFloat(bulkOrderData.qramount || 0);
    const cardAmount = parseFloat(bulkOrderData.cardamount || 0);
    return (cashAmount + qrAmount + cardAmount).toFixed(2);
  };

  const calculateCreditBalance = () => {
    const totalAmount = parseFloat(grandTotal);
    const paymentTotal = parseFloat(calculatePaymentTotal());
    const credit = paymentTotal - totalAmount;
    return credit.toFixed(2);
  };

  return (
    <div className="bg-white min-h-screen" style={{ backgroundColor: 'white' }}>
      <div ref={invoiceRef} className="print-container font-sans p-6 grid min-h-screen" style={{ padding: '24px', fontFamily: 'Arial, sans-serif', backgroundColor: 'white', display: 'grid', gridTemplateRows: 'auto 1fr auto', minHeight: '100vh' }}>
        {/* Header and Content Section - Grid Row 1 & 2 */}
        <div>
          {/* Header */}
          <div className="text-center mb-4">
            <div className="flex mb-4">
              <img src={logoImage} alt="Pertukangan Emas Aliff" className="h-16 mr-4" />
              <div className='text-left'>
                <h1 className="text-3xl font-bold text-black">Pertukangan Emas Aliff</h1>
                <p className="text-sm text-black">Jewelry Repair Services</p>
                <p className="text-xs text-gray-500">Tel: 019-5557417</p>
              </div>
            </div>
            <h2 className="text-2xl font-bold text-black">BULK ORDER INVOICE</h2>
          </div>

          {/* Invoice Info */}
          <div className="flex justify-between text-sm mb-4">
          <div>
            <p><span className="font-semibold">Bulk No :</span> {bulkOrderData.bulkno}</p>
            <p><span className="font-semibold">Date :</span> {formatDate(bulkOrderData.date)}</p>
            <p><span className="font-semibold">Customer Name :</span> <span className="uppercase">{bulkOrderData.customername}</span></p>
          </div>
            <div>
              <p>Print Date: {getCurrentDate()}</p>
              <p>Print Time: <span className='uppercase'>{getCurrentTime()}</span></p>
              <p><span className="font-semibold">Salesperson:</span> <span className="uppercase">{bulkOrderData.employeecreated}</span></p>
              <p><span className="font-semibold">Gold Rate:</span> RM {parseFloat(goldPrice || 0).toFixed(2)} /gram</p>
            </div>
          </div>

          {/* Items Table */}
          <div className="mb-4">
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white border-b border-t border-black text-xs">
                <thead>
                  <tr className="border-b border-black">
                    <th className="py-2 px-2 text-left font-medium text-black">No.</th>
                    <th className="py-2 px-2 text-left font-medium text-black">Item Code</th>
                    <th className="py-2 px-2 text-left font-medium text-black">Description</th>
                    <th className="py-2 px-2 text-left font-medium text-black">Type</th>
                    <th className="py-2 px-2 text-left font-medium text-black">Weight (g)</th>
                    <th className="py-2 px-2 text-left font-medium text-black">Purity</th>
                    <th className="py-2 px-2 text-left font-medium text-black">RM/gram</th>
                    <th className="py-2 px-2 text-left font-medium text-black">Gold Price (RM)</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => {
                    const weight = parseFloat(item.inventory?.weight || 0);
                    const itemGoldPrice = weight * parseFloat(goldPrice || 0);
                    return (
                      <tr key={index} className="border-b">
                        <td className="py-2 px-2">{index + 1}</td>
                        <td className="py-2 px-2 uppercase">{item.inventory?.itemid || ''}</td>
                        <td className="py-2 px-2 uppercase">{item.inventory?.name || ''}</td>
                        <td className="py-2 px-2 uppercase">{item.inventory?.type || ''}</td>
                        <td className="py-2 px-2">{weight}</td>
                        <td className="py-2 px-2">{item.inventory?.purity || ''}</td>
                        <td className="py-2 px-2">{parseFloat(goldPrice || 0).toFixed(2)}</td>
                        <td className="py-2 px-2">{itemGoldPrice.toFixed(2)}</td>
                      </tr>          
                    );
                  })}
                  <tr className="border-t-2 border-black font-semibold">
                    <td className="py-2 px-2 text-left">TOTAL:</td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td className="py-2 px-2">{formatTotalWeight(totalWeight)}</td>
                    <td className="py-2 px-2">-</td>
                    <td className="py-2 px-2">{totalGoldPrice.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          
          {/* Notes Section */}
          {bulkOrderData.notes && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-black mb-2">Notes</h3>
              <div className="border border-black p-3">
                <p className="text-sm leading-relaxed uppercase">{bulkOrderData.notes}</p>
              </div>
            </div>
          )}

          {/* Summary and Payment Section */}
          <div className='flex justify-between'>
            <div></div>
            <div className='w-[40%]'>
              {/* Summary Section */}
              <div className="flex justify-end mb-4 summary-section">
                <div className="w-full">
                  <div className="border border-black px-4 py-2">
                    <div className="flex justify-between mb-2">
                      <span className="text-xs font-medium text-black">Gold Price Subtotal:</span>
                      <span className="text-xs">RM {totalGoldPrice.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span className="text-xs font-medium text-black">Workmanship:</span>
                      <span className="text-xs">RM {workmanshipPrice.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-semibold border-t pt-2">
                      <span className="text-sm">GRAND TOTAL:</span>
                      <span className="text-sm text-black">RM {grandTotal.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Details */}
              <div className="flex justify-end mb-6 payment-section">
                <div className="w-full">
                  <div className="border border-black px-4 py-2">
                    <h4 className="text-sm font-semibold text-black mb-3">Payment Breakdown:</h4>
                    {parseFloat(bulkOrderData.cashamount || 0) > 0 && (
                      <div className="flex justify-between mb-2">
                        <span className="text-xs text-black">Cash:</span>
                        <span className="text-xs">RM {parseFloat(bulkOrderData.cashamount).toFixed(2)}</span>
                      </div>
                    )}
                    {parseFloat(bulkOrderData.qramount || 0) > 0 && (
                      <div className="flex justify-between mb-2">
                        <span className="text-xs text-black">QR Transfer:</span>
                        <span className="text-xs">RM {parseFloat(bulkOrderData.qramount).toFixed(2)}</span>
                      </div>
                    )}
                    {parseFloat(bulkOrderData.cardamount || 0) > 0 && (
                      <div className="flex justify-between mb-2">
                        <span className="text-xs text-black">Card:</span>
                        <span className="text-xs">RM {parseFloat(bulkOrderData.cardamount).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold border-t pt-2">
                      <span className="text-sm text-black">TOTAL PAID:</span>
                      <span className="text-sm text-black">RM {calculatePaymentTotal()}</span>
                    </div>
                    {parseFloat(calculateCreditBalance()) !== 0 && (
                      <div className="flex justify-between mt-2 pt-2 border-t border-black">
                        <span className="text-xs text-black">Credit Balance:</span>
                        <span className="text-xs text-black">
                          {parseFloat(calculateCreditBalance()) > 0 ? '+' : ''}RM {calculateCreditBalance()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Section - Grid Row 3 (Always at bottom) */}
        <div className="border-t border-black pt-4 text-xs mt-auto" style={{ pageBreakInside: 'avoid' }}>
          <div className="flex justify-between">
            {/* Terms and Conditions */}
            <div className="w-[70%]">
              <div className="mb-3">
                <p className="font-semibold">Alamat: Lot 4525 - 13- E, Kg Pantai Dalam, Off Jalan Klang Lama, 59200 Kuala Lumpur.</p>
                <p className="font-semibold">SSM NUMBER - 202503094849 (003716960 - M)</p>
              </div>
              
              <div>
                <p className="font-semibold">TERMS AND CONDITION</p>
                <ol className="list-decimal pl-5 pt-1">
                  <li>SETIAP TEMPAHAN MESTILAH DITINGGALKAN CENGKERAM SEKURANG - KURANGNYA 30% DARIPADA JUMLAH HARGA.</li>
                  <li>HARGA AKAN MENGIKUT PASARAN SEMASA KECUALI CENGKEREMNYA MELEBIHI 75% DARIPADA HARGA.</li>
                  <li>SURAT INI HANYA SAH SEHINGGA 3 BULAN DARIPADA TARIKH BARANG TEMPAHAN YANG SIAP. SELEPAS ITU AKAN DIKIRA HILANG WANG CENGKERAM</li>
                </ol>
              </div>
            </div>

            {/* Signature Lines */}
            <div className='w-[30%] flex justify-end items-end space-x-3'>
              <div className="justify-center items-center text-center">
                <div className="border-b border-black w-24 mb-1"></div>
                <p className="text-[11px] font-medium">Signature</p>
              </div>
              <div className="justify-center items-center text-center">
                <div className="border-b border-black w-24 mb-1"></div>
                <p className="text-[11px] font-medium">Received by</p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default PrintBulkOrder;