#include "server.hpp"

#include <fstream>
#include <sstream>
#include <iostream>
#include <thread>

#include <nlohmann/json.hpp>
using json = nlohmann::json;

#include "types.hpp"
#include <chrono>

using namespace std;

static string read_file(const string& path) {
    ifstream file(path);
    if (!file.is_open()) {
        return "";
    }
    stringstream buffer;
    buffer << file.rdbuf();
    return buffer.str();
}



HTTPServer::HTTPServer(ConfigManager* configManager, StatusManager* statusManager)
    : configM(configManager),
      statusM(statusManager)
{
    setupWebpage();
    setupRoutes();
}

HTTPServer::~HTTPServer()
{
    svr.stop();
}

void HTTPServer::setupWebpage() {
    if (!svr.set_mount_point("/static/", "./static")) {
        cerr << "The directory static does not exist." << endl;
    }

    if (!svr.set_mount_point("/img/", "./img")) {
        cerr << "The directory img does not exist." << endl;
    }

    svr.Get("/", [](const httplib::Request& req, httplib::Response& res) {
        string html_content = read_file("index.html");

        if (!html_content.empty()) {
            res.set_content(html_content, "text/html");
        } else {
            res.status = 404;
            res.set_content("<h1>404 Not Found</h1>", "text/html");
        }
    });

    svr.Get("/manifest.json", [](const httplib::Request& req, httplib::Response& res) {
        string manifest = read_file("manifest.json");

        if (!manifest.empty()) {
            res.set_content(manifest, "application/manifest+json");
        } else {
            res.status = 404;
            res.set_content("{\"error\":\"Manifest not found\"}", "application/json");
        }
    });
}

void HTTPServer::setupRoutes() {
    svr.Get("/api/mode", [&](const httplib::Request& req, httplib::Response& res) {
        const auto& m = configM->getMode();

        string json_payload = "{\"mode\": " + to_string(static_cast<int>(m)) + "}";
        
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(json_payload, "application/json");
    });

    svr.Post("/api/mode", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            auto j = json::parse(req.body);
            const Mode m = static_cast<Mode>(j.at("mode").get<int>());
            
            configM->setMode(m);
            if (configM->writeConfig())
            {
                res.status = 200;
                res.set_content("Configuration updated successfully", "text/plain");
                return;
            }
            else
            {
                cerr << "Error writing config file after setMode!" << endl;
                res.status = 500;
                res.set_content("Internal Server Error: Failed to save configuration", "text/plain");
                return;
            }
        } catch (...) {
            // Invalid JSON
        }
        res.status = 400;
        res.set_content("Invalid JSON", "text/plain");
    });

    svr.Get("/api/relayConfig", [&](const httplib::Request& req, httplib::Response& res) {
        const auto& conf = configM->getRelayConfig();

        string json_payload = "{";
        for (int r = 0; r < 8; r++) {
            json_payload.append("\"" + to_string(r) + "\": " + to_string(static_cast<int>(conf[r])));
            if (r < 7) {
                json_payload.append(", ");
            }
        }
        json_payload.append("}");
        
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(json_payload, "application/json");
    });
    
    svr.Post("/api/relayConfig", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            auto j = json::parse(req.body);
            const Relay id = static_cast<Relay>(j.at("id").get<int>());
            const RelayConfig status = static_cast<RelayConfig>(j.at("status").get<int>());

            configM->setRelayConfigR(id, status);
            if (configM->writeConfig())
            {
                res.status = 200;
                res.set_content("Configuration updated successfully", "text/plain");
                return;
            }
            else
            {
                cerr << "Error writing config file after setRelayConfigR!" << endl;
                res.status = 500;
                res.set_content("Internal Server Error: Failed to save configuration", "text/plain");
                return;
            }
        } catch (...) {
            // Invalid JSON
        }
        res.status = 400;
        res.set_content("Invalid JSON", "text/plain");
    });

    svr.Get("/api/buttonIrrigationTime", [&](const httplib::Request& req, httplib::Response& res) {
        const auto& btnIrrTime = configM->getButtonIrrTime();

        string json_payload = "{\"seconds\": " + to_string(btnIrrTime.count()) + "}";
        
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(json_payload, "application/json");
    });

    svr.Post("/api/buttonIrrigationTime", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            auto j = json::parse(req.body);
            const chrono::seconds duration = static_cast<chrono::seconds>(j.at("seconds").get<int>());
            
            configM->setButtonIrrTime(duration);
            if (configM->writeConfig())
            {
                res.status = 200;
                res.set_content("Configuration updated successfully", "text/plain");
                return;
            }
            else
            {
                cerr << "Error writing config file after setButtonIrrTime!" << endl;
                res.status = 500;
                res.set_content("Internal Server Error: Failed to save configuration", "text/plain");
                return;
            }
        } catch (...) {
            // Invalid JSON
        }
        res.status = 400;
        res.set_content("Invalid JSON", "text/plain");
    });

    svr.Get("/api/scheduled", [&](const httplib::Request& req, httplib::Response& res) {
        if (!req.has_param("relay"))
        {
            res.status = 400;
            res.set_content("Missing relay parameter", "text/plain");
            return;
        }

        const string relayParam = req.get_param_value("relay");
        size_t parsedLength = 0;
        int relayNumber = 0;
        try
        {
            relayNumber = stoi(relayParam, &parsedLength);
        }
        catch (const exception&)
        {
            relayNumber = 0;
        }

        if (parsedLength != relayParam.size() || relayNumber < 1 || relayNumber > 8)
        {
            res.status = 400;
            res.set_content("Relay must be a number from 1 to 8", "text/plain");
            return;
        }

        const auto& scheduledEvents = configM->getScheduledEvents();
        const int relayIndex = relayNumber - 1;
        json response = json::array();

        for (const auto& scheduledE : scheduledEvents)
        {
            if (static_cast<int>(scheduledE.relay) != relayIndex)
            {
                continue;
            }

            response.push_back({
                {"valid", scheduledE.valid},
                {"weekdays", static_cast<int>(scheduledE.weekdays)},
                {"time", scheduledE.startTime.count()},
                {"duration", scheduledE.duration.count()}
            });
        }

        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(response.dump(), "application/json");
    });

    svr.Post("/api/scheduled", [&](const httplib::Request& req, httplib::Response& res) {
        if (!req.has_param("relay")) {
            res.status = 400;
            res.set_content("Missing relay parameter", "text/plain");
            return;
        }

        const string relayParam = req.get_param_value("relay");
        size_t parsedLength = 0;
        int relayNumber = 0;
        try {
            relayNumber = stoi(relayParam, &parsedLength);
        }
        catch (const exception&) {
            relayNumber = 0;
        }

        if (parsedLength != relayParam.size() || relayNumber < 1 || relayNumber > 8) {
            res.status = 400;
            res.set_content("Relay must be a number from 1 to 8", "text/plain");
            return;
        }

        try {
            const auto eventList = json::parse(req.body);
            if (!eventList.is_array()) {
                throw std::invalid_argument("Request body must be a JSON array of schedule events");
            }

            const Relay relay = static_cast<Relay>(relayNumber - 1);
            vector<scheduledEvent> updatedEvents;
            updatedEvents.reserve(configM->getScheduledEvents().size());

            for (const auto& scheduledEvent : configM->getScheduledEvents()) {
                if (static_cast<int>(scheduledEvent.relay) != static_cast<int>(relay)) {
                    updatedEvents.push_back(scheduledEvent);
                }
            }

            for (const auto& event : eventList) {
                if (!event.is_object()
                    || event.size() != 4
                    || !event.contains("valid")
                    || !event.contains("weekdays")
                    || !event.contains("time")
                    || !event.contains("duration")) {
                    throw std::invalid_argument("Each event must contain valid, weekdays, time and duration");
                }

                const bool valid = event.at("valid").get<bool>();
                const int weekdays = event.at("weekdays").get<int>();
                const int time = event.at("time").get<int>();
                const int duration = event.at("duration").get<int>();

                if (weekdays < 0 || weekdays > 0x7f
                    || time < -1 || time >= 24 * 60 // time = -1: empty time arg in web interface
                    || duration < 0) {
                    throw std::invalid_argument("Invalid schedule event values");
                }

                updatedEvents.push_back({
                    valid,
                    relay,
                    chrono::seconds(duration),
                    static_cast<WeekdayMask>(weekdays),
                    chrono::minutes(time)
                });
            }

            configM->setScheduledEvents(updatedEvents);

            if (!configM->writeConfig()) {
                res.status = 500;
                res.set_content("Internal Server Error: Failed to save configuration", "text/plain");
                return;
            }

            res.set_header("Access-Control-Allow-Origin", "*");
            res.set_content(eventList.dump(), "application/json");
        } catch (const json::exception& ex) {
            cerr << "Invalid schedule JSON: " << ex.what() << endl;
            res.status = 400;
            res.set_content("Invalid JSON", "text/plain");
        } catch (const std::exception& ex) {
            cerr << "Invalid schedule configuration: " << ex.what() << endl;
            res.status = 400;
            res.set_content(ex.what(), "text/plain");
        }
    });

    svr.Post("/api/buttonPressAction", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            auto j = json::parse(req.body);
            const int buttonNumber = j.at("button").get<int>();
            if (buttonNumber < 0 || buttonNumber >= 8) {
                res.status = 400;
                res.set_content("Invalid button number", "text/plain");
                return;
            }
            
            configM->setButtonPress(buttonNumber);
            if (!configM->writeConfig()) {
                res.status = 500;
                res.set_content("Internal Server Error: Failed to save configuration", "text/plain");
                return;
            }

            res.set_header("Access-Control-Allow-Origin", "*");
            res.set_content("Button press action updated successfully", "text/plain");
            return;
        } catch (...) {
            // Invalid JSON
        }
        res.status = 400;
        res.set_content("Invalid JSON", "text/plain");
    });

    svr.Get("/api/log", [&](const httplib::Request& req, httplib::Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(
            readFile(
                "../tAqua_Daemon/taqua.log"
            ),
            "text/plain");
    });

    svr.Get("/api/status", [&](const httplib::Request& req, httplib::Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Content-Type", "text/event-stream");
        res.set_header("Cache-Control", "no-cache");
        res.set_header("Connection", "keep-alive");

        res.set_chunked_content_provider(
            "text/event-stream",
            [statusM = this->statusM, sentInitial = false, lastVersion = std::uint64_t{0}](size_t, httplib::DataSink& sink) mutable {
            if (!sink.is_writable()) {
                return false;
            }

            const auto snapshot = sentInitial
                ? statusM->waitForChange(lastVersion, chrono::seconds(1))
                : statusM->getSnapshot();

            if (!sink.is_writable()) {
                return false;
            }

            if (sentInitial && snapshot.version == lastVersion) {
                const string heartbeat = ": keepalive\n\n";
                return sink.write(heartbeat.data(), heartbeat.size());
            }

            sentInitial = true;
            lastVersion = snapshot.version;

            json response;

            response["irrigationStatus"] = json::array();
            for (int i = 0; i < 8; ++i) {
                response["irrigationStatus"].push_back(static_cast<int>(snapshot.irrStatus[i]));
            }

            response["irrigationProgress"] = json::array();
            for (int i = 0; i < 8; ++i) {
                response["irrigationProgress"].push_back(snapshot.irrProgress[i]);
            }

            response["queueInformation"] = snapshot.queueInfo;
            response["scheduledInformation"] = snapshot.scheduledInfo;

            string sse_frame = "data: ";
            sse_frame += response.dump();
            sse_frame += "\n\n";

            return sink.write(sse_frame.data(), sse_frame.size());
        });
    });

    svr.Get("/api/qc_states", [&](const httplib::Request& req, httplib::Response& res) {
        const auto& states = configM->getQCStates();

        string json_payload = "{\"qc_states\": " + to_string(static_cast<int>(states)) + "}";
        
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(json_payload, "application/json");
    });

    svr.Post("/api/qc_states", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            auto j = json::parse(req.body);
            const uint8_t states = static_cast<uint8_t>(j.at("states").get<int>());
            
            configM->setQCStates(states);
            if (configM->writeConfig())
            {
                res.status = 200;
                res.set_content("Configuration updated successfully", "text/plain");
                return;
            }
            else
            {
                cerr << "Error writing config file after setQCStates!" << endl;
                res.status = 500;
                res.set_content("Internal Server Error: Failed to save configuration", "text/plain");
                return;
            }
        } catch (...) {
            // Invalid JSON
        }
        res.status = 400;
        res.set_content("Invalid JSON", "text/plain");
    });
}

void HTTPServer::start(const string& host, int port) {
    cout << "Server starting at http://localhost:" << port << "..." << endl;

    if (!svr.listen(host.c_str(), port)) {
        cerr << "Error: Port " << port << " is already in use or inaccessible!" << endl;
    }
}

void HTTPServer::stop() noexcept
{
    svr.stop();
}
