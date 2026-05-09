import React, { useEffect, useState } from 'react'
import './List.css'
import { url, currency } from '../../assets/assets'
import axios from 'axios';
import { toast } from 'react-toastify';

const List = () => {

  const [list, setList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchList = async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${url}/api/food/list`)
      if (response.data.success && Array.isArray(response.data.data)) {
        setList(response.data.data);
      }
      else {
        toast.error(response.data.message || "Error")
        setList([]);
      }
    } catch (error) {
      console.error("Failed to fetch food list", error);
      toast.error(error.response?.data?.message || "Error")
      setList([]);
    } finally {
      setIsLoading(false);
    }
  }

  const removeFood = async (foodId) => {
    try {
      const response = await axios.post(`${url}/api/food/remove`, {
        id: foodId
      })
      await fetchList();
      if (response.data.success) {
        toast.success(response.data.message);
      }
      else {
        toast.error(response.data.message || "Error")
      }
    } catch (error) {
      console.error("Failed to remove food", error);
      toast.error(error.response?.data?.message || "Error")
    }
  }

  useEffect(() => {
    fetchList();
  }, [])

  return (
    <div className='list add flex-col'>
      <p>All Foods List</p>
      <div className='list-table'>
        {isLoading && <p>Loading foods...</p>}
        <div className="list-table-format title">
          <b>Image</b>
          <b>Name</b>
          <b>Category</b>
          <b>Price</b>
          <b>Action</b>
        </div>
        {list.map((item, index) => {
          return (
            <div key={item._id || index} className='list-table-format'>
              <img src={`${url}/images/` + item.image} alt="" />
              <p>{item.name}</p>
              <p>{item.category}</p>
              <p>{currency}{item.price}</p>
              <p className='cursor' onClick={() => removeFood(item._id)}>x</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default List
