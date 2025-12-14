// 引入axios
import axios from 'axios';
import store from '@/store'

let baseUrl="http://localhost:8000/";
// 创建axios实例
const httpService = axios.create({
    // url前缀-'http:xxx.xxx'
    // baseURL: process.env.BASE_API, // 需自定义
    baseURL:baseUrl,
    // 请求超时时间（视频录制启动可能需要更长时间）
    timeout: 15000 // 15秒，给摄像头检测和启动足够的时间
});

//添加请求和响应拦截器
// 添加请求拦截器
httpService.interceptors.request.use(function (config) {
    // 只在有 Token 时才设置 Authorization 头
    const token = window.sessionStorage.getItem('token');
    if (token) {
        config.headers.AUTHORIZATION = token;
    }
    return config;
}, function (error) {
    // 对请求错误做些什么
    return Promise.reject(error);
});

// 添加响应拦截器
httpService.interceptors.response.use(function (response) {
    // 对响应数据做点什么
    // 统一处理业务错误
    if (response.data && response.data.code !== 200) {
        // 如果是401错误，清除token并跳转登录
        if (response.data.code === 401) {
            window.sessionStorage.clear();
            // 避免循环跳转
            if (window.location.pathname !== '/login') {
                window.location.href = '/#/login';
            }
        }
    }
    return response;
}, function (error) {
    // 对响应错误做点什么
    // 处理HTTP错误
    if (error.response) {
        const status = error.response.status;
        const data = error.response.data;
        
        // 401 未授权 - 清除token并跳转登录
        if (status === 401) {
            window.sessionStorage.clear();
            if (window.location.pathname !== '/login') {
                window.location.href = '/#/login';
            }
        }
        
        // 返回错误信息
        if (data) {
            // 尝试多种方式获取错误信息
            const errorMsg = data.msg || data.message || data.info || data.error || JSON.stringify(data);
            
            // 静默处理车牌识别失败的错误（这是正常情况，画面中可能没有车牌）
            if (status === 400 && errorMsg && (
                errorMsg.includes('车牌识别失败') || 
                errorMsg.includes('未识别到有效车牌')
            )) {
                // 静默处理，不输出到控制台
                return Promise.reject(error);
            }
            
            console.error('API错误:', errorMsg);
            console.error('完整错误数据:', data);
        } else {
            console.error('HTTP错误:', status, error.response.statusText);
        }
    } else if (error.request) {
        // 请求已发出但没有收到响应
        console.error('网络错误: 无法连接到服务器');
    } else {
        // 其他错误
        console.error('请求错误:', error.message);
    }
    
    return Promise.reject(error);
});

/*网络请求部分*/

/*
 *  get请求
 *  url:请求地址
 *  params:参数
 * */
export function get(url, params = {}) {
    return new Promise((resolve, reject) => {
        httpService({
            url: url,
            method: 'get',
            params: params
        }).then(response => {
            resolve(response);
        }).catch(error => {
            reject(error);
        });
    });
}

/*
 *  post请求
 *  url:请求地址
 *  params:参数
 * */
export function post(url, params = {}) {
    return new Promise((resolve, reject) => {
        httpService({
            url: url,
            method: 'post',
            data: params
        }).then(response => {
            console.log(response)
            resolve(response);
        }).catch(error => {
            console.log(error)
            reject(error);
        });
    });
}

/*
 *  delete请求
 *  url:请求地址
 *  params:参数
 * */
export function del(url, params = {}) {
    return new Promise((resolve, reject) => {
        httpService({
            url: url,
            method: 'delete',
            data: params
        }).then(response => {
            console.log(response)
            resolve(response);
        }).catch(error => {
            console.log(error)
            reject(error);
        });
    });
}


/*
 *  文件上传
 *  url:请求地址
 *  params:参数
 * */
export function fileUpload(url, params = {}) {
    return new Promise((resolve, reject) => {
        httpService({
            url: url,
            method: 'post',
            data: params,
            headers: { 'Content-Type': 'multipart/form-data' }
        }).then(response => {
            resolve(response);
        }).catch(error => {
            reject(error);
        });
    });
}

export function getServerUrl(){
    return baseUrl;
}

export default {
    get,
    post,
    del,
    fileUpload,
    getServerUrl
}
