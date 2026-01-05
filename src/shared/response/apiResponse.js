class ApiResponse {
    constructor(success, message, data = null, error = null) {
        this.success = success;
        this.message = message;
        this.data = data;
        this.error = error;
        this.timestamp = new Date().toISOString();
    }

    static success(message, data) {
        return new ApiResponse(true, message, data);
    }

    static error(message, error = null) {
        return new ApiResponse(false, message, null, error);
    }
}

module.exports = ApiResponse;
